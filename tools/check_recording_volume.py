"""Exercise monitoring admission in disposable, offline Linux containers after a Debug build."""
from pathlib import Path
import re
import subprocess
import time


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True, timeout=90).strip()


# This client shares only the isolated API's loopback. No host ports, broker or database.
PROBE = """
const base = 'http://127.0.0.1:8080'
const response = await fetch(base + '/api/v1/roles')
const text = await (await fetch('http://127.0.0.1:8081/metrics?scope=recording')).text()
const blocked = text.match(/^sqm_recording_blocked ([01])/m)?.[1]
const alive = await fetch(base + '/health/live')
console.log(response.status, Number(response.headers.get('Retry-After')) > 0, blocked, alive.status)
"""


def check(box, blocked):
    value = docker("run", "--pull=never", "--rm", "--network", "container:" + box, "--read-only",
                   "--cap-drop=ALL", "node:24.19.0-alpine", "node", "--input-type=module", "-e", PROBE)
    print("blocked" if blocked else "writable", value)
    if value != ("503 true 1 200" if blocked else "401 false 0 200"):
        raise RuntimeError("Unexpected status, retry, alert or liveness")


def drill(build, writable):
    args = ["run", "--pull=never", "--rm", "--detach", "--network=none", "--read-only", "--cap-drop=ALL",
            "--tmpfs", "/tmp:rw,nosuid,nodev,size=16m", "--workdir", "/app",
            "--mount", f"type=bind,source={build},target=/app,readonly"]
    if writable:
        args += ["--tmpfs", "/recording:rw,nosuid,nodev,size=1m"]
    for setting in ("ASPNETCORE_URLS=http://127.0.0.1:8080;http://127.0.0.1:8081", "Metrics__Port=8081",
                    "ASPNETCORE_ENVIRONMENT=Development", "DOTNET_PROCESSOR_COUNT=2",
                    "Monitoring__RecordingEnabled=true", "Monitoring__QueuePath=/recording",
                    "Postgres__ConnectionString=Host=127.0.0.1;Port=1;Timeout=1;Pooling=false",
                    "Import__RunWorkerInProcess=false", "ImportStorage__RootPath=/tmp/import",
                    "Security__Notices__Enabled=false", "Audit__SealingEnabled=false",
                    "Logging__LogLevel__Default=Error", "HOME=/tmp"):
        args += ["-e", setting]
    box = docker(*args, "mcr.microsoft.com/dotnet/aspnet:10.0.16", "dotnet", "Sqm.Api.dll")
    if not re.fullmatch("[a-f0-9]{64}", box):
        raise RuntimeError("Missing new container id")
    try:
        for _ in range(90):
            if docker("exec", box, "sh", "-c", "grep -c ':1F90 .* 0A ' /proc/net/tcp || true") != "0":
                break
            time.sleep(0.5)
        check(box, not writable)
        if writable:
            # Even a failed write must be ENOSPC on this specific, disposable tmpfs.
            docker("exec", box, "sh", "-ec",
                   "grep -q ' /recording tmpfs ' /proc/mounts && "
                   "dd if=/dev/zero of=/recording/filler bs=4096 count=257 2>/tmp/dd.log || "
                   "grep -q 'No space left on device' /tmp/dd.log")
            check(box, True)
            docker("exec", box, "truncate", "-s", "0", "/recording/filler")
            check(box, False)
    finally:
        docker("stop", "--time", "3", box)


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[1] / "backend/src/Sqm.Api/bin/Debug/net10.0"
    if not (path / "Sqm.Api.dll").is_file():
        raise SystemExit("Build Sqm.Api first.")
    drill(path, False)
    drill(path, True)
