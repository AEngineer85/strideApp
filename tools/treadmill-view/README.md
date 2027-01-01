# Treadmill view

A 3D treadmill that does what STRIDE's simulator is doing: the belt runs at the
simulated speed and the deck tilts to the simulated incline. It opens in a browser
window of its own, beside the emulator, and needs nothing installed.

It only watches. It asks the simulator for its state and sends no commands. It
refuses any answer that isn't marked as simulated, and only reads from the
computer it runs on.

## Use it

1. Start the STRIDE simulator in the Android emulator.
2. Let the computer reach it. Do this again each time the emulator restarts:

   ```sh
   adb forward tcp:8750 tcp:8750
   ```

3. Open `treadmill-view.html`. Chrome may ask to let the page reach apps on this
   device: allow it, because the simulator is one.

It connects by itself. Drag to look around, scroll to zoom, or pick a camera.
**Play a demo** shows made-up numbers, and says so, when no simulator is running.

If the simulator stops answering or freezes, the numbers go blank and the belt
stops. That means "unknown", not "stopped".

## How true it is

The belt speed and the deck's angle are to scale (12% is 6.8 degrees), and the belt
is 22 x 60 in. The rest is drawn by eye, not measured from a real C 1750. That
includes the console and the size of its screen.

## What it reads

`GET http://127.0.0.1:8750/state`, ten times a second:

```json
{"v":1,"simulated":true,"seq":123,"beltKph":8.0,"targetKph":8.0,
 "inclinePct":2.5,"targetInclinePct":3.0,"mode":"running","safetyKey":true}
```

`mode` is `idle`, `running`, `paused` or `off`. `seq` goes up whenever the simulated
board does something; if it stands still for 3 seconds, the view says the simulator
has frozen. Everything but `v`, `simulated`, `beltKph` and `inclinePct` may be null.
Another port works with `?state=http://127.0.0.1:9000/state`.

## Change it

`treadmill-view.html` is built from `src/`, with three.js inside it:

```sh
npm ci
npm test
npm run build
```
