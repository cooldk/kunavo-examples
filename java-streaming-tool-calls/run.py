#!/usr/bin/env python3
"""Resolve fixed Maven profiles, then test Java clients under a macOS loopback sandbox."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
CLIENTS = {'openai': 'OpenAiProbe', 'spring': 'SpringAiProbe', 'langchain': 'LangChainProbe'}
PROFILE = '''(version 1)
(allow default)
(deny network*)
(allow network-outbound (remote ip "localhost:*"))
(allow network-inbound (local ip "localhost:*"))
'''


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def invoke(command, env, cwd, timeout):
    started = now()
    try:
        p = subprocess.run([str(x) for x in command], env=env, cwd=cwd,
                           capture_output=True, text=True, timeout=timeout)
        return {'started_at': started, 'finished_at': now(), 'exit_code': p.returncode,
                'stdout': p.stdout, 'stderr': p.stderr}
    except subprocess.TimeoutExpired as e:
        def text(v):
            return v.decode(errors='replace') if isinstance(v, bytes) else (v or '')
        return {'started_at': started, 'finished_at': now(), 'exit_code': None,
                'timeout_seconds': timeout, 'stdout': text(e.stdout), 'stderr': text(e.stderr)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--java-home', required=True, type=Path)
    parser.add_argument('--maven', required=True, type=Path)
    parser.add_argument('--work-dir', required=True, type=Path)
    parser.add_argument('--clients', nargs='+', choices=list(CLIENTS), default=list(CLIENTS))
    parser.add_argument('--skip-resolve', action='store_true')
    parser.add_argument('--output', type=Path, help='Raw report path; defaults to the isolated work directory.')
    args = parser.parse_args()
    if sys.platform != 'darwin' or not Path('/usr/bin/sandbox-exec').is_file():
        parser.error('This runner requires macOS sandbox-exec; it will not silently run unconfined.')
    work = args.work_dir.resolve()
    work.mkdir(parents=True, exist_ok=True)
    task_home = work / 'task-home'
    task_home.mkdir(exist_ok=True)
    settings = work / 'empty-settings.xml'
    settings.write_text('<settings xmlns="http://maven.apache.org/SETTINGS/1.2.0"><mirrors/><proxies/><servers/><profiles/></settings>\n')
    sandbox = work / 'runtime.sb'
    sandbox.write_text(PROFILE)
    env = {'PATH': '/usr/bin:/bin', 'TMPDIR': str(work),
           'JAVA_HOME': str(args.java_home.resolve()), 'LANG': 'en_US.UTF-8',
           'MAVEN_SKIP_RC': 'true', 'MAVEN_OPTS': '-Duser.home=' + str(task_home)}
    java = args.java_home.resolve() / 'bin/java'
    javac = args.java_home.resolve() / 'bin/javac'
    report = {'started_at': now(), 'network': {'dependency_resolution': 'Maven Central; before runtime sandbox',
              'runtime': 'macOS sandbox denies network except localhost; HTTP server and clients bind/use 127.0.0.1',
              'auth': 'constant loopback-placeholder; no environment credential read',
              'environment': 'explicit allowlist; no inherited credentials or proxy settings'},
              'java': invoke([java, '-version'], env, work, 15), 'clients': {}, 'source_sha256': {}}
    for profile in args.clients:
        row = {}
        report['clients'][profile] = row
        cp_file = work / (profile + '.cp')
        if not args.skip_resolve:
            row['resolve'] = invoke([args.maven.resolve(), '-B', '-ntp', '-s', settings, '-gs', settings,
                '-f', ROOT / 'pom.xml', '-Dmaven.repo.local=' + str(work / 'm2'),
                '-P' + profile, 'dependency:build-classpath', '-Dmdep.outputFile=' + str(cp_file)], env, work, 1800)
            if row['resolve']['exit_code'] != 0:
                row['status'] = 'dependency_resolution_failed'
                continue
        if not cp_file.exists():
            row['status'] = 'classpath_missing'
            continue
        cp = cp_file.read_text().strip()
        jars = [Path(p).resolve() for p in cp.split(os.pathsep)]
        row['resolved_jars'] = [{'coordinate_path': str(p.relative_to(work / 'm2')),
            'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in jars]
        classes = work / ('classes-' + profile)
        classes.mkdir(exist_ok=True)
        row['compile'] = invoke([javac, '--release', '21', '-cp', cp, '-d', classes,
            ROOT / 'common/lab/Fixture.java', ROOT / 'clients' / (CLIENTS[profile] + '.java')], env, work, 60)
        if row['compile']['exit_code'] != 0:
            row['status'] = 'compile_failed'
            continue
        row['run'] = invoke(['/usr/bin/sandbox-exec', '-f', sandbox, java,
            '-Duser.home=' + str(task_home), '-Djava.net.preferIPv4Stack=true', '-cp', str(classes) + os.pathsep + cp,
            'lab.' + CLIENTS[profile]], env, work, 45)
        row['status'] = 'runtime_failed'
        try:
            row['result'] = json.loads(row['run']['stdout'])
            if row['run']['exit_code'] == 0 and row['result']['assertions_passed'] == 27 and row['result']['cases_failed'] == 0:
                row['status'] = 'passed'
            elif row['run']['exit_code'] is None:
                row['status'] = 'runtime_timeout_after_results'
            else:
                row['status'] = 'fixture_cases_failed'
        except (ValueError, KeyError):
            row['status'] = 'runtime_failed_no_result'
    for p in [ROOT / 'pom.xml', ROOT / 'run.py', *ROOT.rglob('*.java')]:
        report['source_sha256'][str(p.relative_to(ROOT))] = hashlib.sha256(p.read_bytes()).hexdigest()
    report['finished_at'] = now()
    report['all_requested_passed'] = all(r['status'] == 'passed' for r in report['clients'].values())
    output = args.output.resolve() if args.output else work / ('results-' + '-'.join(args.clients) + '.json')
    output.write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({'result_file': str(output), 'clients': {k: r['status'] for k, r in report['clients'].items()},
                      'all_requested_passed': report['all_requested_passed']}, indent=2))
    return 0 if report['all_requested_passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
