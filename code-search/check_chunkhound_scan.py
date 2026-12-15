"""Check the installed ChunkHound scanner with two temporary files.

Run with the same Python as ChunkHound
    python -I -B check_chunkhound_scan.py
No project path, token, index database or model is needed.
"""

import inspect
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory


def check(root: Path) -> int:
    import chunkhound
    import chunkhound_native
    from chunkhound.utils.file_patterns import walk_directory_tree

    print("ChunkHound", chunkhound.__version__)
    depth_supported = "max_depth" in inspect.signature(walk_directory_tree).parameters
    print("Python walker accepts max_depth =", depth_supported)
    print("Native IgnoreMatcher available =", hasattr(chunkhound_native, "IgnoreMatcher"))

    (root / "top.py").write_text("x = 1\n", encoding="utf-8")
    (root / "nested").mkdir()
    (root / "nested" / "child.py").write_text("y = 2\n", encoding="utf-8")

    def scan(**kwargs):
        files, _ = walk_directory_tree(
            root, root, ["**/*.py"], [], {}, **kwargs
        )
        return sorted(Path(p).resolve().relative_to(root).as_posix() for p in files)

    if scan() != ["nested/child.py", "top.py"]:
        print("FAIL  Unexpected recursive scan result")
        return 1
    print("PASS  Recursive scan found both temporary files")
    if depth_supported:
        if scan(max_depth=1) != ["top.py"]:
            print("FAIL  Depth limit returned the wrong files")
            return 1
        print("PASS  Depth limit kept only the top-level file")
    else:
        print("SKIP  This Python walker predates max_depth")
    return 0


def main() -> int:
    previous = Path.cwd()
    with TemporaryDirectory(prefix="chunkhound-scan-") as folder:
        root = Path(folder).resolve()
        try:
            os.chdir(root)
            return check(root)
        except ImportError as exc:
            if "IgnoreMatcher" in str(exc):
                print("FAIL  The native package lacks IgnoreMatcher")
            else:
                print("FAIL  ChunkHound or a dependency could not be imported")
        except TypeError as exc:
            if "max_depth" in str(exc) and "unexpected keyword" in str(exc):
                print("FAIL  The native scanner rejects max_depth")
            else:
                print("FAIL  Unexpected scanner arguments")
        except Exception as exc:
            print("FAIL  Scanner raised", type(exc).__name__)
        finally:
            os.chdir(previous)
    return 1


if __name__ == "__main__":
    sys.exit(main())
