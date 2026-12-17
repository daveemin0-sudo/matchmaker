# Hook Me by Sam sounds

| File | What it is | Also in the Android app as |
| --- | --- | --- |
| `hook-ring.mp3` | Incoming call ringtone (4 seconds, loops while it rings) | `android/app/src/main/res/raw/hook_ring.ogg` |
| `hook-message.mp3` | New message sound (under 1 second) | `android/app/src/main/res/raw/hook_message.ogg` |

## Where they come from

Both sounds were made for Hook Me by Sam from scratch by `tools/make-sounds.py`: every sample
is computed in that script (soft bell notes in E major). No recordings, samples, loops or
sound packs from anyone else were used, and nothing was bought.

## Licence

Original work made for this project. Hook Me by Sam (HOOKMEBYSAM ENTERPRISES) may use, change
and ship them anywhere, including in the paid app and its store listings. No attribution to
anyone else is needed.

## Silent mode

- Android app, ringing in the background: the sounds belong to the "Calls" and "Messages"
  notification channels, so silent and vibrate mode, Do Not Disturb and the person's own choice
  of sound in the phone's settings all apply as for any other app.
- Inside the app (open on screen): the app asks the phone's ring setting first; nothing plays on
  silent, and only a buzz on vibrate.

## Changing them

Edit `tools/make-sounds.py`, run it, then the ffmpeg lines at the top of that file. A changed
sound needs new notification channel ids in `NotificationHelper.java` (Android keeps a channel's
sound forever once it exists).
