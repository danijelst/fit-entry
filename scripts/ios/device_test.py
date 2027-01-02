"""Uses the app in iOS simulators and checks its files. Every part runs even if one before it failed, because a run takes long.
Only a failure of the first flow ends the test of a device, because then the app is probably still locked."""
import glob
import json
import os
import signal
import subprocess
import sys
import threading
import time

APP = "com.danijelst.fitentry"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath("device-test")
DEVICES = {
    "ipad": ("iPad (A16)", ["workout", "backup", "landscape"]),
    "duo": ("iPhone Duo", ["workout"]),
    "iphone": ("iPhone 17", ["workout"]),
}
failures = []


def run(*args, timeout=180, check=True):
    # With a session of its own, because Maestro starts Java, which would go on after a timeout and keep this waiting.
    started = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
    try:
        out, err = started.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        os.killpg(started.pid, signal.SIGKILL)
        out, err = started.communicate()
        raise RuntimeError(f"{' '.join(args)}\nno end after {timeout} s\n{out[-3000:]}{err[-3000:]}")
    if check and started.returncode:
        raise RuntimeError(f"{' '.join(args)}\n{out[-3000:]}{err[-3000:]}")
    return out


def part(name, action):
    started = time.time()
    try:
        action()
        print(f"ok   {name}, {time.time() - started:.0f} s", flush=True)
        return True
    except Exception as e:
        failures.append(name)
        print(f"FAIL {name}, {time.time() - started:.0f} s\n{e}", flush=True)
        return False


def find_device(name):
    """The oldest system that has this device, because that is what the SDK in use surely supports."""
    for _, devices in sorted(json.loads(run("xcrun", "simctl", "list", "devices", "available", "-j"))["devices"].items()):
        for d in devices:
            if d["name"] == name:
                return d["udid"]
    raise RuntimeError(f"no simulator {name}")


def notify(udid, *args):
    run("xcrun", "simctl", "spawn", udid, "notifyutil", *args, timeout=180)


def settle():
    """After its first start, a simulator keeps all cores busy for up to 20 minutes, and then even small commands time out.
    Hundreds of processes wait at first. With a hundred or less, the tests ran well."""
    end = time.time() + 1500
    while (load := os.getloadavg()[0]) > 100 and time.time() < end:
        time.sleep(5)
    print(f"     load {load:.0f} on {os.cpu_count()} cores", flush=True)


def enroll(udid):
    """A simulator always claims to have a passcode, so the app locks itself. With a finger or face it can be opened from here."""
    notify(udid, "-s", "com.apple.BiometricKit.enrollmentChanged", "1")
    notify(udid, "-p", "com.apple.BiometricKit.enrollmentChanged")


class Owner:
    """Shows the right finger or face all the time, so that the app opens at every start."""

    def __init__(self, udid):
        self.udid, self.gone = udid, threading.Event()

    def __enter__(self):
        self.thread = threading.Thread(target=self.stay, daemon=True)
        self.thread.start()

    def stay(self):
        while not self.gone.wait(4):
            try:
                notify(self.udid, "-p", "com.apple.BiometricKit_Sim.fingerTouch.match", "-p", "com.apple.BiometricKit_Sim.pearl.match")
            except RuntimeError as e:
                print(f"no finger: {e}", flush=True)

    def __exit__(self, *_):
        self.gone.set()
        self.thread.join()


def words(folder):
    """What Maestro saw last, for a look at a failure without the pictures."""
    seen = sorted(glob.glob(f"{folder}/**/screen-hierarchy/*.json", recursive=True), key=os.path.getmtime)
    found = []

    def walk(node):
        a = node.get("attributes") or {}
        text = a.get("accessibilityText") or a.get("text") or a.get("title")
        if text:
            found.append(f"{text} {a.get('bounds')}")
        for child in node.get("children") or []:
            walk(child)

    if seen:
        with open(seen[-1]) as f:
            walk(json.load(f))
    return "; ".join(found)


def maestro(udid, folder, name):
    """On a busy Mac, Maestro sometimes cannot find the simulator and ends before the first step. Only then it may try again."""
    for attempt in range(3):
        try:
            return run("maestro", "--device", udid, "test", "--test-output-dir", folder, f"{HERE}/{name}.yaml", timeout=900)
        except Exception:
            if attempt == 2 or glob.glob(f"{folder}/*/{name}/commands.json"):
                raise
            print(f"     {name}: Maestro did not start, once more", flush=True)
            settle()


def flow(udid, key, name):
    folder = f"{OUT}/{key}-{name}"
    try:
        out = maestro(udid, folder, name)
        for line in out.splitlines():
            if "WARNED" in line:
                print(f"     {line.strip()}", flush=True)
    except Exception as e:
        run("xcrun", "simctl", "io", udid, "screenshot", f"{folder}-FAILED.png", check=False)
        raise RuntimeError(f"{e}\nseen: {words(folder)}")


def read(picture):
    """The words in a picture."""
    reader = f"{OUT}/../build/read"
    if not os.path.exists(reader):
        run("swiftc", "-O", f"{HERE}/read.swift", "-o", reader, timeout=300)
    return run(reader, picture)


def health(udid, key):
    """Maestro cannot always answer the question. So the log tells what came after it."""
    flow(udid, key, "health")
    for picture in sorted(glob.glob(f"{OUT}/{key}-health/**/takeScreenshot/*.png", recursive=True)):
        print(f"     {os.path.basename(picture)}: {' | '.join(read(picture).split(chr(10)))}", flush=True)


def health_question(udid, key):
    """On an iPad, Maestro does not see the system's question at all, so this reads it from the picture.
    That the system asks proves that the app has the right to ask. The iPhone Duo tests the answer."""
    flow(udid, key, "ask-health")
    picture = f"{OUT}/{key}-health-question.png"
    end = time.time() + 240
    while True:
        run("xcrun", "simctl", "io", udid, "screenshot", picture)
        seen = read(picture)
        if "Select All" in seen:
            return
        if time.time() > end:
            raise RuntimeError(f"no question about health data, seen: {seen}")
        time.sleep(3)


def kept_from_backups(path):
    return "com_apple_backup_excludeItem" in run("xattr", path)


def files(udid, with_backup):
    data = run("xcrun", "simctl", "get_app_container", udid, APP, "data").strip()
    folder = f"{data}/Library/Application Support/FitEntry"
    with open(f"{folder}/fit-entry.db", "rb") as f:
        db = f.read()
    assert len(db) > 4096 and not db.startswith(b"SQLite format 3"), "the database is not encrypted"
    for path in glob.glob(f"{folder}/*"):
        with open(path, "rb") as f:
            assert b"Kniebeuge" not in f.read(), f"readable: {path}"
    assert kept_from_backups(folder), "iCloud would copy the database"
    # The Files app shows everything in here.
    shown = os.listdir(f"{data}/Documents")
    backups = [n for n in shown if n.endswith(".fitentry")]
    assert shown == backups, f"unexpected files in Documents: {shown}"
    if with_backup:
        assert len(backups) == 1, f"backups: {backups}"
        with open(f"{data}/Documents/{backups[0]}") as f:
            content = f.read()
        assert json.loads(content) and "Kniebeuge" not in content
        assert kept_from_backups(f"{data}/Documents/{backups[0]}"), "iCloud would copy the backup"


def quiet(udid):
    """An app in the simulator is a process of this Mac, so the Mac can tell its connections."""
    pid = run("xcrun", "simctl", "launch", "--terminate-running-process", udid, APP).split()[-1]
    for _ in range(15):
        os.kill(int(pid), 0)
        used = run("lsof", "-nP", "-a", "-p", pid, "-i", check=False)
        assert not used.strip(), f"the app uses the network:\n{used}"
        time.sleep(1)
    log = run("xcrun", "simctl", "spawn", udid, "log", "show", "--last", "10m", "--predicate", 'process == "FitEntry"', "--style", "compact", timeout=120)
    assert "Kniebeuge" not in log, "the log tells an exercise"


def main(app, key):
    os.makedirs(OUT, exist_ok=True)
    name, flows = DEVICES[key]
    run("xcrun", "simctl", "shutdown", "all")
    udid = find_device(name)

    def boot():
        run("xcrun", "simctl", "bootstatus", udid, "-b", timeout=600)
        settle()
        enroll(udid)
        run("xcrun", "simctl", "install", udid, app, timeout=300)
        settle()

    if part(f"start {name}", boot):
        part("lock", lambda: flow(udid, key, "lock"))
        with Owner(udid):
            if part(flows[0], lambda: flow(udid, key, flows[0])):
                for f in flows[1:]:
                    part(f, lambda: flow(udid, key, f))
                if key == "ipad":
                    part("health question", lambda: health_question(udid, key))
                if key == "duo":
                    part("health", lambda: health(udid, key))
        part("files", lambda: files(udid, "backup" in flows))
        if key == "ipad":
            part("network and log", lambda: quiet(udid))
    run("xcrun", "simctl", "shutdown", "all", check=False)
    if failures:
        sys.exit(f"failed: {', '.join(failures)}")


main(*sys.argv[1:])
