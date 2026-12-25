"""Corre un extractor en un proceso aparte y mide tiempo y memoria. Lo corta con SIGKILL al llegar al tope."""

import os
import signal
import subprocess
import tempfile
import threading
import time

NODE = ["pdfjs", "pdfjs-columns", "pdfium-wasm", "mammoth", "officeparser", "own-docx"]
PDF = ["pdfjs", "pdfjs-columns", "pdfium-wasm", "officeparser", "pypdfium2", "pdfminer", "pypdf"]
DOCX = ["mammoth", "officeparser", "own-docx", "python-docx", "docx2python", "docx2txt"]


def command(library, path):
    if library in NODE:
        return ["node", "/lab/src/extract.mjs", library, str(path)]
    return ["python", "/lab/src/extract.py", library, str(path)]


def run(args, timeout=30, env=None):
    with tempfile.TemporaryFile() as out, tempfile.TemporaryFile() as err:
        started = time.perf_counter()
        child = subprocess.Popen(args, stdout=out, stderr=err, start_new_session=True, env=env)
        killed = threading.Event()

        def kill():
            killed.set()
            os.killpg(child.pid, signal.SIGKILL)

        timer = threading.Timer(timeout, kill)
        timer.start()
        _, status, usage = os.wait4(child.pid, 0)
        timer.cancel()
        child.returncode = os.waitstatus_to_exitcode(status)
        seconds = time.perf_counter() - started
        out.seek(0)
        err.seek(0)
        stdout, stderr = out.read(), err.read().decode(errors="replace")
    if killed.is_set():
        result = "timeout"
    elif child.returncode == -signal.SIGKILL:
        result = "oom"
    elif child.returncode == 0:
        result = "ok"
    else:
        result = "error" if child.returncode == 3 else f"crash({child.returncode})"
    return dict(result=result, seconds=seconds, rss_mb=usage.ru_maxrss / 1024, stdout=stdout, stderr=stderr)
