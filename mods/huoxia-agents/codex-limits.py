"""Read the Codex account quota over stdio on a Unix host."""
import json
import os
import shutil
import signal
import subprocess

# hc exec does not run a login shell, so PATH may miss Homebrew / npm installs.
# The npm build is a node script (#!/usr/bin/env node), so node's folder must be on PATH too.
home = os.path.expanduser("~")
extra = [f"{home}/.local/bin", "/opt/homebrew/bin", "/usr/local/bin", f"{home}/.npm-global/bin", f"{home}/.bun/bin"]
os.environ["PATH"] = os.pathsep.join([os.environ.get("PATH", "")] + [d for d in extra if os.path.isdir(d)])
CODEX = shutil.which("codex") or "codex"


def timeout(signum, frame):
    raise TimeoutError("Codex quota request timed out")


def request(server, message):
    server.stdin.write(json.dumps(message) + "\n")
    server.stdin.flush()


with subprocess.Popen(
    [CODEX, "app-server", "--listen", "stdio://"],
    stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
) as server:
    signal.signal(signal.SIGALRM, timeout)
    signal.alarm(6)
    try:
        request(server, {"id": 1, "method": "initialize",
                         "params": {"clientInfo": {"name": "huoxia", "version": "1"}}})
        for line in server.stdout:
            reply = json.loads(line)
            if reply.get("error"):
                break
            if reply.get("id") == 1:
                request(server, {"method": "initialized"})
                request(server, {"id": 2, "method": "account/rateLimits/read", "params": {}})
            elif reply.get("id") == 2:
                result = reply["result"]
                bucket = (result.get("rateLimitsByLimitId") or {}).get("codex") or result["rateLimits"]
                print(json.dumps({key: bucket.get(key) for key in ("primary", "secondary")}))
                break
    finally:
        signal.alarm(0)
        server.stdin.close()
        try:
            server.wait(timeout=0.5)
        except subprocess.TimeoutExpired:
            server.kill()
