"""Measure RQ uniqueness against actual result retention in a private Redis child."""

import argparse
import importlib.metadata
import json
import logging
import pathlib
import subprocess
import tempfile
import time

from redis import Redis
from redis.exceptions import ConnectionError as RedisConnectionError
from rq import Queue, SimpleWorker
from rq.exceptions import DuplicateJobError
from rq.job import Job

from probe_tasks import record_execution


checks = []


def check(label, condition):
    if not condition:
        raise AssertionError(label)
    checks.append(label)


def wait_until(predicate, seconds=5):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if predicate():
            return
        time.sleep(0.02)
    raise AssertionError("condition did not become true before deadline")


def attempt_duplicate(queue, socket_path, counter, job_id, ttl):
    try:
        queue.enqueue(record_execution, socket_path, counter,
                      job_id=job_id, unique=True, result_ttl=ttl)
    except DuplicateJobError:
        return "DuplicateJobError"
    return "enqueued"


def run_case(connection, socket_path, name, ttl, release):
    queue = Queue(name, connection=connection)
    counter = "fixture:" + name
    job_id = name + "-stable-id"
    job = queue.enqueue(record_execution, socket_path, counter,
                        job_id=job_id, unique=True, result_ttl=ttl)
    queued_duplicate = attempt_duplicate(queue, socket_path, counter, job_id, ttl)
    check(name + ": duplicate queued job rejected", queued_duplicate == "DuplicateJobError")
    check(name + ": duplicate did not add queue entry", queue.count == 1)
    SimpleWorker([queue], connection=connection).work(burst=True, logging_level=logging.CRITICAL)
    check(name + ": initial synthetic work ran once", int(connection.get(counter)) == 1)
    exists_after_work = Job.exists(job_id, connection=connection)
    redis_ttl = connection.ttl(job.key)

    if ttl == 0:
        check(name + ": successful job deleted immediately", not exists_after_work and redis_ttl == -2)
        retained_duplicate = "not attempted: already absent"
    else:
        check(name + ": successful job retained", exists_after_work)
        check(name + ": retention TTL matches configured mode",
              redis_ttl == -1 if ttl == -1 else 0 < redis_ttl <= ttl)
        retained_duplicate = attempt_duplicate(queue, socket_path, counter, job_id, ttl)
        check(name + ": retained completed job still rejects duplicate", retained_duplicate == "DuplicateJobError")

    if release == "expiry":
        wait_until(lambda: not Job.exists(job_id, connection=connection))
    elif release == "explicit_delete":
        job.delete()
    check(name + ": job absent at release boundary", not Job.exists(job_id, connection=connection))
    after_release = attempt_duplicate(queue, socket_path, counter, job_id, ttl)
    check(name + ": same ID can be enqueued after deletion", after_release == "enqueued")
    SimpleWorker([queue], connection=connection).work(burst=True, logging_level=logging.CRITICAL)
    executions = int(connection.get(counter))
    check(name + ": second enqueue really ran work again", executions == 2)
    return {
        "case": name, "result_ttl": ttl, "queued_duplicate": queued_duplicate,
        "job_exists_after_first_work": exists_after_work,
        "redis_ttl_class_after_work": "absent" if redis_ttl == -2 else "persistent" if redis_ttl == -1 else "positive",
        "completed_duplicate": retained_duplicate, "release": release,
        "same_id_after_release": after_release, "synthetic_executions": executions,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--redis-server", required=True, type=pathlib.Path,
                        help="Executable path; a NEW private child is started with TCP disabled.")
    args = parser.parse_args()
    executable = args.redis_server.resolve(strict=True)
    result = {"rq": importlib.metadata.version("rq"), "redis_py": importlib.metadata.version("redis"),
              "scope": "Synthetic jobs in one SimpleWorker at a time; private Redis Unix socket, no TCP or persistence.",
              "cases": []}
    logging.disable(logging.CRITICAL)
    with tempfile.TemporaryDirectory(prefix="rq-window-") as directory:
        socket_path = str(pathlib.Path(directory) / "r.sock")
        process = subprocess.Popen([str(executable), "--port", "0", "--unixsocket", socket_path,
                                    "--unixsocketperm", "700", "--save", "", "--appendonly", "no",
                                    "--dir", directory], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        connection = Redis(unix_socket_path=socket_path)
        try:
            def ready():
                if process.poll() is not None:
                    raise RuntimeError("private Redis child exited before readiness")
                try:
                    return connection.ping()
                except RedisConnectionError:
                    return False
            wait_until(ready)
            check("new server is empty", connection.dbsize() == 0)
            result["redis_server"] = connection.info("server")["redis_version"]
            check("TCP listeners disabled", connection.config_get("port")["port"] == "0")
            check("snapshot persistence disabled", connection.config_get("save")["save"] == "")
            check("AOF persistence disabled", connection.config_get("appendonly")["appendonly"] == "no")
            for case in [("immediate", 0, "immediate"), ("expires", 2, "expiry"),
                         ("finite_delete", 60, "explicit_delete"), ("persistent_delete", -1, "explicit_delete")]:
                result["cases"].append(run_case(connection, socket_path, *case))
        finally:
            connection.close()
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)
            process.stderr.close()
        check("private child terminated", process.poll() is not None)
    check("private directory removed", not pathlib.Path(directory).exists())
    result["cleanup"] = {"child_stopped": True, "temporary_directory_removed": True,
                         "existing_redis_services_accessed": False}
    result["checks"] = checks
    result["checks_passed"] = len(checks)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
