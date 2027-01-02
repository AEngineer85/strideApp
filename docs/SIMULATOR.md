# STRIDE without a treadmill

The simulator build is the real STRIDE app with a pretend motor board. Use it to try workouts, plans, pausing, the safety key and the summary on a computer.

It has no code that can open a treadmill's motor board, and it installs as **STRIDE Simulator**, beside the real app rather than over it.

## Set up an emulator

1. Install [Android Studio](https://developer.android.com/studio) and open it once, so it downloads the Android SDK.
2. On the welcome screen choose **More Actions → Virtual Device Manager**, then add a device.
3. Pick a landscape tablet of 1280×800, such as **10.1in WXGA (Tablet)**, and an Android 9 (API 28) image. On an Apple Silicon Mac use an **arm64-v8a** image.
4. Start it, and turn it to landscape.

This is a stand-in. Your console's Android version and screen size may differ.

## Install

Drag `app-sim.apk` onto the emulator, or build it yourself with the emulator running:

```sh
cd console/stride
./run.sh sim
```

`run.sh sim` only installs to an emulator, even if a treadmill is connected too.

## Use it

Everything on screen works as it does on a treadmill. The yellow strip above the app holds the parts that aren't on its screen:

| | |
|---|---|
| **Pull safety key** | Stops the belt, as the real key does. Put it back in before starting again. |
| **Console STOP** | The machine's own stop button. |
| **Console speed + / −** | The machine's own speed buttons. They need a moving belt. |
| **Hold grips** | Gives a heart rate that climbs with effort. |

## Which one is this?

The simulator and the treadmill app are separate builds. Neither contains the other's motor-board code, so there is no setting to remember.

```sh
cd console/stride
./check-apk.sh path/to/file.apk
```

It prints `treadmill` or `simulator`, whatever the file is called. `run.sh` makes the same check before it installs. On screen, only the simulator has the yellow strip, and **Settings → About** ends its version in `-sim`.

## Watch the belt from another program

The simulator reports what the pretend belt and deck are doing, and takes no commands:

```sh
adb forward tcp:8750 tcp:8750
curl http://127.0.0.1:8750/state
```

The [3D treadmill view](../tools/treadmill-view/README.md) reads this.

`seq` stops rising if the app stops talking to the board.

## What it can't tell you

The pretend board follows what is recorded for a C 1750 with a FitPro 1 board: 1.6 to 20 km/h and −3 to 12%. The calories and the heart rate are made up. It doesn't copy a FitPro 2 (Gen 7) board, and it has no Bluetooth strap or Zwift.

How quickly it responds comes from reviewers' timings. None is confirmed to be the 2019 model (NTL14119), and no one has timed this console's own machine:

| | Rate | Where it comes from |
|---|---|---|
| Belt speeding up | 1.2 km/h per second | 1 to 12 mph in about 15 s ([Treadmill Review Guru](https://www.treadmillreviewguru.com/nordictrack-commercial-1750-treadmill-review/)), and 15 to 20 s from lowest to highest speed ([BarBend](https://barbend.com/nordictrack-1750-treadmill-review/)). Another review found it slower. |
| Belt stopping | 2.8 km/h per second | 6 mph to a standstill in about 3.4 s with the safety key ([Garage Gym Reviews](https://garagegymreviews.com/nordictrack-commercial-1750-review)). Using it for PAUSE and STOP is an assumption. |
| Belt slowing down | 2.5 km/h per second | An estimate: the figure STRIDE already uses. |
| Deck | 0.8% per second | Highest incline to level in about 15 s (BarBend), taken as 12%. Using it going up is an assumption. |

In a guided workout the deck also waits for STRIDE, which moves it 1% every 3 seconds.

Something working here is not proof that it is safe on a belt. Follow [SAFETY.md](../SAFETY.md) and test on an empty belt first.
