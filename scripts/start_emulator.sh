#!/usr/bin/env bash
# Starts an Android emulator on a GitHub runner and waits until it is ready.
set -euo pipefail

echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules > /dev/null
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm

bin="$ANDROID_HOME/cmdline-tools/latest/bin"
adb="$ANDROID_HOME/platform-tools/adb"
image='system-images;android-35;google_apis;x86_64'
# avdmanager and the emulator otherwise look in different folders.
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"

(yes || true) | "$bin/sdkmanager" --licenses > /dev/null || true
"$bin/sdkmanager" --install "$image" emulator platform-tools > /dev/null
echo no | "$bin/avdmanager" create avd -n test -k "$image" -d pixel_6 --force
nohup "$ANDROID_HOME/emulator/emulator" -avd test -no-window -no-audio -no-boot-anim -no-snapshot \
  -gpu swiftshader_indirect -memory 4096 > emulator.log 2>&1 &

for _ in $(seq 120); do
  if [ "$("$adb" shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ]; then
    "$adb" shell cmd alarm set-timezone "$(bash "$(dirname "$0")/morning.sh")"
    echo "emulator is ready, $("$adb" shell date)"
    exit 0
  fi
  sleep 3
done
tail -40 emulator.log
echo '::error::The emulator did not start.'
exit 1
