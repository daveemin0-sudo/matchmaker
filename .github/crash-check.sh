#!/bin/bash
# Diagnostic only: repeat the call tests and print the crash when one happens.
./gradlew :app:assembleDebug :app:assembleDebugAndroidTest --no-daemon -q || exit 1
adb install -r -g app/build/outputs/apk/debug/app-debug.apk
adb install -r -g app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
bad=0
for i in $(seq 1 12); do
  adb shell pm clear com.hookmebysam.app >/dev/null
  adb logcat -c; adb logcat -b crash -c
  out=$(adb shell am instrument -w com.hookmebysam.app.test/androidx.test.runner.AndroidJUnitRunner)
  if echo "$out" | grep -q "^OK"; then echo "RUN $i OK"; else
    bad=$((bad+1)); echo "RUN $i BAD"; echo "$out" | tail -40
    echo "--- crash buffer"; adb logcat -b crash -d | tail -80
    echo "--- main"; adb logcat -d | grep -iE "Render ?Process|chromium|FATAL|AndroidRuntime|DEBUG  |tombstone|has died|Killing|lowmemory|lmkd|ActivityManager: Process|WIN DEATH|SIG" | tail -80
  fi
done
echo "BAD RUNS: $bad of 12"
