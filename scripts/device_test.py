"""Uses the installed app on an emulator and checks what only a real device can show."""
import json
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta

import uiautomator2

APP = "com.danijelst.fitentry"
OUT = "device-test"
HEIGHT = 2400  # of the Pixel 6 in start_emulator.sh
PASSWORD = "Hantelbank-Test-2026"
os.makedirs(OUT, exist_ok=True)
shots = 0
reader = None
started = None


def adb(*args, binary=False, check=True):
    done = subprocess.run(["adb", *args], capture_output=True, timeout=120)
    if check and done.returncode:
        raise RuntimeError(f"adb {args}: {done.stderr.decode()}")
    return done.stdout if binary else done.stdout.decode(errors="replace")


def nodes():
    """Everything on the screen. The reader keeps running on the phone, because starting it takes seconds."""
    global reader
    for _ in range(5):
        try:
            reader = reader or uiautomator2.connect()
            found = list(ET.fromstring(reader.dump_hierarchy()).iter("node"))
            if found:
                return found
        except Exception as e:
            print(f"reading the screen failed, starting again: {type(e).__name__}", flush=True)
            reader = None
        time.sleep(1)
    raise RuntimeError("no screen content")


def label(n):
    return (n.get("content-desc") or n.get("text") or "").replace("\u00a0", " ")


def find(pattern, timeout=20, scroll=False, up=False, first=False, sheet=False):
    """The last match, because a sheet comes after the screen behind it. In a sheet, `first` takes the body picture instead of the list.
    `sheet` leaves out the screen behind, for what the sheet shows only after an animation."""
    end = time.time() + timeout
    before = None
    while True:
        seen = nodes()
        if sheet:
            seen = seen[max((i for i, n in enumerate(seen) if label(n) == "Schließen"), default=len(seen)):]
        hits = [n for n in seen if re.search(pattern, label(n))]
        if hits:
            hit = hits[0 if first else -1]
            _, top, _, bottom = map(int, re.findall(r"\d+", hit.get("bounds")))
            # What peeks out at the edge is scrolled into view first, as far as that goes.
            edge = scroll and bottom > HEIGHT * 0.9 or up and top < HEIGHT * 0.05
            if not edge or hit.get("bounds") == before:
                return hit
            before = hit.get("bounds")
        if time.time() > end:
            shot("missing")
            raise AssertionError(f"not on screen: {pattern}\n" + "\n".join(filter(None, map(label, seen))))
        if scroll:
            adb("shell", "input", "swipe", "500", "1500", "500", "900", "300")
        if up:
            adb("shell", "input", "swipe", "500", "900", "500", "1500", "300")
        time.sleep(1)


def gone(pattern, timeout=20):
    end = time.time() + timeout
    while any(re.search(pattern, label(n)) for n in nodes()):
        assert time.time() < end, f"still on screen: {pattern}"
        time.sleep(0.5)


def tap(pattern, **kw):
    """Waits until the element stands still, otherwise a sheet that slides in would be missed."""
    place = None
    while place != (place := find(pattern, **kw).get("bounds")):
        time.sleep(0.2)
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", place))
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
    time.sleep(1)


def answer(pattern, **kw):
    """Taps a button of a system dialog until it is gone, because Android can drop a tap right after the dialog opens."""
    for _ in range(4):
        tap(pattern, **kw)
        try:
            return gone(pattern, timeout=4)
        except AssertionError:
            print(f"tap was ignored: {pattern}", flush=True)
    raise AssertionError(f"dialog does not close: {pattern}")


def type_text(text):
    adb("shell", "input", "text", text)
    time.sleep(1)


def shot(name):
    global shots
    shots += 1
    with open(f"{OUT}/{shots:02d}-{name}.png", "wb") as f:
        f.write(adb("exec-out", "screencap", "-p", binary=True))


def launch():
    adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")


def restart():
    adb("shell", "am", "force-stop", APP)
    launch()


def step(text):
    """Prints how long the step before took."""
    global started
    now = time.time()
    if started:
        print(f"   {now - started:.0f} s", flush=True)
    started = now
    print(f"== {text}", flush=True)


def main(apk):
    # Right after the start, the emulator may drop the connection once. So this asks again until the shell really is root.
    for _ in range(20):
        adb("wait-for-device")
        adb("root", check=False)
        time.sleep(3)
        if adb("shell", "id", "-u", check=False).strip() == "0":
            break
    else:
        raise RuntimeError("no root on the emulator")
    adb("install", "-r", apk)
    adb("logcat", "-c")

    # A moving figure would keep uiautomator waiting. One picture below shows it with motion.
    adb("shell", "settings", "put", "global", "transition_animation_scale", "0")

    step("first start, log a set, rest timer")
    launch()
    find("Satz 1 speichern", timeout=60)
    shot("start")
    tap("^Gewicht erhöhen")
    tap("^Gewicht erhöhen")
    tap("Satz 1 speichern")
    answer("^(Allow|Zulassen)$", timeout=15)
    # The app schedules the alert once Android has reported the answer, which takes longer on a busy machine.
    end = time.time() + 20
    while APP not in adb("shell", "dumpsys", "alarm") and time.time() < end:
        time.sleep(1)
    shot("rest")
    if APP not in adb("shell", "dumpsys", "alarm"):
        granted = re.findall(r"POST_NOTIFICATIONS: granted=\w+", adb("shell", "dumpsys", "package", APP))
        raise AssertionError(f"the rest alert is not scheduled, {granted}")
    # uiautomator only reads a screen that stands still, and the countdown never does.
    width, height = map(int, re.findall(r"(\d+)x(\d+)", adb("shell", "wm", "size"))[-1])
    adb("shell", "input", "tap", str(int(width * 0.73)), str(int(height * 0.92)))
    find("Satz 2 speichern")

    step("a killed app keeps the set")
    restart()
    find("1 von 19 Sätzen", timeout=60)
    shot("after-kill")

    step("stopwatch for an exercise held for seconds")
    tap("^Übung . von ., Plank,")
    tap("^Stoppuhr starten$")
    time.sleep(3)
    shot("stopwatch")
    adb("shell", "input", "tap", str(int(width * 0.73)), str(int(height * 0.92)))  # It never stands still either.
    seconds = int(find("^Sekunden, s$").get("text"))
    assert 3 <= seconds < 30, f"the stopwatch measured {seconds} s"  # 30 was there before.
    shot("stopwatch-stopped")
    tap("^Übung . von ., Kniebeuge,")

    step("exercise animation")
    adb("shell", "settings", "put", "global", "transition_animation_scale", "1")
    time.sleep(1)
    tap("Bewegung von Kniebeuge groß zeigen")
    frames = []
    for n in range(3):
        shot(f"motion-{n}")
        with open(f"{OUT}/{shots:02d}-motion-{n}.png", "rb") as f:
            frames.append(f.read())
        time.sleep(0.7)
    assert len(set(frames)) > 1, "the figure does not move"
    adb("shell", "settings", "put", "global", "transition_animation_scale", "0")
    time.sleep(1)
    find("Oberschenkel und Gesäß")
    adb("shell", "input", "keyevent", "BACK")

    step("the database is encrypted and nothing leaks into the log")
    db = adb("exec-out", "cat", f"/data/data/{APP}/files/SQLite/fit-entry.db", binary=True)
    assert len(db) > 4096, "database not found"
    assert not db.startswith(b"SQLite format 3"), "database is not encrypted"
    assert b"Kniebeuge" not in db
    for name in adb("shell", "ls", f"/data/data/{APP}/files/SQLite").split():
        assert b"Kniebeuge" not in adb("exec-out", "cat", f"/data/data/{APP}/files/SQLite/{name}", binary=True), name

    step("other screens")
    tap("^Verlauf")
    tap("^Trainings$")
    find("Einheit A, 1 Satz")
    shot("history")
    tap("^Plan")
    find("^Oberschenkel vorn$")
    shot("plan")

    step("choose exercises by body part")
    tap("Übung hinzufügen", scroll=True)
    find("^113 Übungen")
    tap("^Ohne Geräte$", scroll=True)
    find("^34 Übungen", scroll=True)
    tap("^Alle Übungen$", up=True)
    tap("^Brust$", up=True)
    find("^Mittlere Brust$")
    shot("close-up")
    tap("^Obere Brust$", first=True)
    find("^3 passende Übungen")
    tap("^Aufheben$")
    tap("^Waden$", sheet=True)
    find("^6 passende Übungen")
    tap("^Obere Wade$", first=True)
    shot("body-filter")
    find("^3 passende Übungen")
    tap("^Wadenheben im Stehen hinzufügen", scroll=True)
    find("^Wadenheben im Stehen wieder entfernen")
    shot("body-parts")
    tap("^Schließen$")
    tap("^Wadenheben im Stehen", scroll=True)
    tap("^Standardgewicht in kg$", scroll=True)
    type_text("40")
    adb("shell", "input", "keyevent", "BACK")
    tap("^Standardgewicht speichern$", scroll=True)
    find("^Wadenheben im Stehen: 40 kg als Standard$")
    tap("^Wadenheben im Stehen(?!:)", scroll=True)
    shot("default-weight")
    tap("Aus dem Plan entfernen", scroll=True)
    find("Wadenheben im Stehen entfernt")

    step("make a plan automatically and undo it")
    tap("^Plan automatisch erstellen$", scroll=True)
    tap("^Alles auswählen$", scroll=True)
    tap("^Weiter$", scroll=True)
    find("^Dauer pro Training$")
    shot("plan-days")
    tap("^Plan zusammenstellen$", scroll=True, timeout=60)
    find("^etwa .* Minuten$")
    shot("plan-draft")
    tap("^Plan übernehmen$", scroll=True, timeout=90)
    find("^Neuer Plan übernommen$")
    tap("^Rückgängig$")

    step("a third unit for every day")
    tap("^Einheiten ändern$", up=True)
    tap("^Einheit hinzufügen$", scroll=True)
    tap("^Jeden Tag$", scroll=True)
    find("^Keine festen Tage$", scroll=True)
    shot("days")
    tap("^Einheiten speichern$", scroll=True)
    find("^Einheiten gespeichert$")
    tap("^Einheit C$")
    find("^Diese Einheit hat noch keine Übungen")
    shot("third-day")
    gone("^Einheiten gespeichert$")  # Its undo button covers the next one for 8 seconds.
    tap("^Einheiten ändern$", up=True)
    tap("^Einheit C ändern$", scroll=True)
    tap("^Einheit C entfernen$", scroll=True)
    tap("^Einheiten speichern$", scroll=True)
    find("^Einheiten gespeichert$")
    find("^Kniebeuge", scroll=True)  # Einheit A, because the third unit is gone
    tap("^Gesundheit")
    time.sleep(4)
    shot("health-permission")
    adb("shell", "am", "force-stop", "com.google.android.healthconnect.controller", check=False)
    adb("shell", "input", "keyevent", "BACK")
    for name in ("WEIGHT", "BODY_FAT", "LEAN_BODY_MASS", "BODY_WATER_MASS", "BONE_MASS", "BASAL_METABOLIC_RATE", "HEART_RATE"):
        adb("shell", "pm", "grant", APP, f"android.permission.health.READ_{name}")
    restart()
    find("1 von 19 Sätzen", timeout=60)
    tap("^Verlauf")
    tap("^Körper$")
    find("^In Health Connect sind noch keine Körperwerte gespeichert")
    tap("^Trainings$")
    tap("Einheit A, 1 Satz")
    find(r"^\d\d:\d\d Uhr$")
    find("^In Health Connect gibt es für diese Zeit keinen Puls")
    shot("workout-times")
    tap("^Training$")

    step("import from the web app")
    export = {
        "format": "fit-entry-web-export", "version": 1, "plan": None,
        "workouts": [{
            "datum": "2026-01-02", "tag": "B", "notiz": "", "geaendert": "2026-01-02T10:00:00.000Z", "plan": ["B1", "A1"],
            "werte": {"A1_0_kg": 2.5, "A1_0_wdh": 6, "B1_0_kg": 20, "B1_0_wdh": 10, "B1_1_kg": 22.5, "B1_1_wdh": 8},
        }],
    }
    with open(f"{OUT}/web.json", "w") as f:
        json.dump(export, f)
    adb("push", f"{OUT}/web.json", "/sdcard/Download/web-export.json")
    tap("Einstellungen")
    shot("settings")
    pick("Exportdatei öffnen", "web-export.json")
    find("1 Training mit 3 Sätzen")
    shot("import")
    tap("^Übernehmen")
    find("1 Training übernommen")

    tap("^OK$")

    step("automatic backup into a folder")
    tap("^Automatische Sicherung$", scroll=True)
    tap("^Passwort, mindestens")
    type_text(PASSWORD)
    adb("shell", "input", "keyevent", "BACK")
    tap("Passwort wiederholen")
    type_text(PASSWORD)
    adb("shell", "input", "keyevent", "BACK")
    shot("auto-backup")
    tap("Ordner wählen")
    time.sleep(3)
    shot("folder-picker")
    tap("(?i)^(use this folder|diesen ordner verwenden)$")
    answer("(?i)^(allow|zulassen)$")
    find("Automatische Sicherung eingeschaltet", timeout=60)
    shot("auto-backup-on")
    check_auto_backup(sets=4)
    tap("^OK$")
    tap("Zurück")
    tap("^Gewicht erhöhen")
    tap("Satz 2 speichern")
    shot("record")
    adb("shell", "input", "keyevent", "HOME")
    time.sleep(4)
    check_auto_backup(sets=5)
    restart()
    find("2 von 19 Sätzen", timeout=60)
    find("Satz 2, 7,5 kg × 6, Bestwert")
    tap("^Verlauf")
    find("Bestwert: 7,5 kg × 6")
    find("^Gewicht, \\+5 kg seit 02.01.26", scroll=True)
    find("^Wiederholungen, ±0 Wdh. seit 02.01.26", scroll=True)
    shot("progress")
    tap("^3 Monate$", up=True)
    find("^In diesem Zeitraum gibt es nur ein Training")
    tap("^Wochen$", up=True)
    find("^Diese Woche: 2 Sätze in 1 Training$")
    tap("^Volumen$")
    find("^Diese Woche: 75 kg bewegt$")
    shot("weeks")
    tap("^Oberschenkel vorn$", scroll=True)
    find("^Oberschenkel vorn: 2 Sätze$")
    shot("zones")
    tap("^Training$")

    step("backup, readable by an independent implementation")
    tap("Einstellungen")
    tap("Sicherung erstellen")
    tap("^Passwort, mindestens")
    type_text(PASSWORD)
    adb("shell", "input", "keyevent", "BACK")
    tap("Passwort wiederholen")
    type_text(PASSWORD)
    adb("shell", "input", "keyevent", "BACK")
    tap("Weiter zum Speichern")
    folder = f"/data/data/{APP}/cache/backup"
    for _ in range(60):
        name = adb("shell", "ls", folder, check=False).strip()
        if name.endswith(".fitentry"):
            break
        time.sleep(1)
    time.sleep(3)
    shot("share")
    backup = adb("exec-out", "cat", f"{folder}/{name}", binary=True)
    with open(f"{OUT}/backup.fitentry", "wb") as f:
        f.write(backup)
    subprocess.run(["npx", "tsx", "scripts/check_backup.ts", f"{OUT}/backup.fitentry", PASSWORD, "2", "5"], check=True)

    step("restore on a fresh installation, wrong password first")
    adb("push", f"{OUT}/backup.fitentry", "/sdcard/Download/backup.fitentry")
    adb("shell", "pm", "clear", APP)
    time.sleep(3)  # a second later, Android kills whatever belongs to the old task, even if the app has just started again
    launch()
    find("0 von 19 Sätzen", timeout=60)
    tap("Einstellungen")
    pick("Aus Sicherung wiederherstellen", "backup.fitentry")
    tap("^Passwort$")
    type_text("falsch-falsch-1")
    adb("shell", "input", "keyevent", "BACK")
    tap("Sicherung öffnen")
    find("Passwort stimmt nicht", timeout=60)
    tap("Passwort, bearbeiten|^Passwort$|^•+$")
    adb("shell", "input", "keyevent", "MOVE_END")
    adb("shell", "input", "keyevent", *["DEL"] * 20)
    type_text(PASSWORD)
    adb("shell", "input", "keyevent", "BACK")
    tap("Sicherung öffnen")
    find("2 Trainings", timeout=60)
    shot("restore")
    tap("^Wiederherstellen")
    find("Sicherung wiederhergestellt")
    tap("^OK$")
    tap("^Frau$", scroll=True)
    adb("shell", "input", "keyevent", "BACK")
    tap("^Plan$")
    find("^Oberschenkel vorn$")
    shot("body-female")
    tap("^Verlauf")
    tap("^Trainings$")
    find("Einheit B, 3 Sätze", scroll=True)
    shot("restored")

    step("app lock with the device PIN")
    adb("shell", "locksettings", "set-pin", "1234")
    restart()
    time.sleep(6)
    seen = " ".join(map(label, nodes()))
    assert "Sätzen" not in seen and "Kniebeuge" not in seen, "workout visible while locked"
    type_text("1234")
    adb("shell", "input", "keyevent", "ENTER")
    find("von 19 Sätzen", timeout=30)
    adb("shell", "locksettings", "clear", "--old", "1234")

    step("training reminder at the chosen time")
    tap("Einstellungen")
    tap("^Trainingserinnerung$")
    answer("^(Allow|Zulassen)$", timeout=15)
    find(r"^Mo\., Do\. um 18:00 Uhr$")
    tap("^Uhrzeit: 18:00$")
    shot("clock")
    tap("^OK$")
    find("^Uhrzeit: 18:00$")
    shot("reminder")
    adb("shell", "input", "keyevent", "HOME")
    # Half a minute before the next Monday, 18:00, on the phone's own clock.
    now = datetime.strptime(adb("shell", "date", "+%Y-%m-%d").strip(), "%Y-%m-%d")
    monday = now + timedelta(days=(7 - now.weekday()) % 7 or 7, hours=17, minutes=59, seconds=30)
    adb("shell", "settings", "put", "global", "auto_time", "0")
    adb("shell", "date", monday.strftime("%m%d%H%M%Y.%S"))
    time.sleep(45)
    adb("shell", "cmd", "statusbar", "expand-notifications")
    find("^Zeit für dein Training$", timeout=60)
    shot("reminder-notification")
    tap("^Zeit für dein Training$")
    find("von .* Sätzen", timeout=60)

    log = adb("logcat", "-d")
    # Print every crash, but only one of this app's own processes is its fault.
    crashes = adb("logcat", "-d", "-b", "crash", "-v", "brief")
    if crashes.strip():
        print("== crash log\n" + "\n".join(crashes.splitlines()[:120]), flush=True)
    assert not re.search(rf"Process: {re.escape(APP)}\b|>>> {re.escape(APP)}\b", crashes + log), "the app crashed"
    own = [line for line in log.splitlines() if "ReactNativeJS" in line]
    print("\n".join(own[-40:]))
    assert not re.search(r"PRAGMA key|[0-9a-f]{64}|Kniebeuge", "\n".join(own)), "private data in the log"
    step("all device checks passed")


def check_auto_backup(sets):
    """One file per day, readable by an independent implementation."""
    names = [n for n in adb("shell", "ls", "/sdcard/Documents").split() if n.startswith("fit-entry-auto-")]
    assert len(names) == 1, names
    with open(f"{OUT}/auto.fitentry", "wb") as f:
        f.write(adb("exec-out", "cat", f"/sdcard/Documents/{names[0]}", binary=True))
    subprocess.run(["npx", "tsx", "scripts/check_backup.ts", f"{OUT}/auto.fitentry", PASSWORD, "2", str(sets)], check=True)


def pick(button, file):
    """Opens the system's file picker and chooses a file from Downloads."""
    tap(button, scroll=True)
    time.sleep(3)
    if not any(file in label(n) for n in nodes()):
        tap("Show roots|Navigationsleiste")
        tap("^Downloads?$")
    tap(re.escape(file))


try:
    main(sys.argv[1])
finally:
    shot("end")
    with open(f"{OUT}/logcat.txt", "w") as f:
        f.write(adb("logcat", "-d", check=False))
