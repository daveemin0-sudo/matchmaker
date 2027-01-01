#!/bin/sh
# For the Android tests on GitHub (.github/workflows/android.yml). A freshly started emulator's Google
# Play services fetch their settings and then restart themselves ("TimedProcessReaper: Scheduling
# killing of process to refresh configuration"). Android closes any app using them at that moment, ours
# included, and the test that was running fails with "Process crashed". So the tests start once Play
# services have been the same process, and planned no restart, for 45 seconds; after 5 minutes they start anyway.
same=0; last=""
for i in $(seq 1 60); do
  pid=$(adb shell pidof com.google.android.gms.persistent | tr -d '\r')
  now=$(adb shell date +%s | tr -d '\r')
  planned=$(adb logcat -d -v epoch -s TimedProcessReaper 2>/dev/null | grep -i schedul | tail -1 | awk '{print int($1)}')
  if [ -n "$pid" ] && [ "$pid" = "$last" ] && [ $((now - ${planned:-0})) -ge 45 ]; then same=$((same + 1)); else same=0; fi
  last=$pid
  [ "$same" -ge 9 ] && { echo "Play services are settled (process $pid) after $((i * 5)) seconds."; exit 0; }
  sleep 5
done
echo "Play services still weren't settled after 5 minutes; the tests start anyway."
