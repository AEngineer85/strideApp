# What's different in this version

This is a fork of [keranm/strideApp](https://github.com/keranm/strideApp), starting from its 1.0.3 release. This page lists what we've added or changed since, and what each thing does. Everything else works as described in [USING.md](USING.md).

Each feature gets a section here in the same pull request that adds it. Say what it does, what it saves, whether it can move the belt or the deck, and what it was tested on.

## Climb and descent in workouts

Added in [#3](https://github.com/AEngineer85/strideApp/pull/3).

**What it does.** Every recorded workout now keeps its total climb and its total descent, worked out from the distance covered and the incline the treadmill reports. Before, uphill and downhill were added together, so a hill up and back down was saved as about zero.

**Where you see it.** The Original interface's summary has a Climbed figure, in feet if the display is set to miles and metres if not. The other six interfaces already showed climb, in metres, and haven't changed.

**What it saves.**

| | |
|---|---|
| `climbM` | Total climb in metres, uphill only. |
| `descentM` | Total descent in metres, as a positive number. |
| `elevationM` | Height in metres relative to the start, in the second-by-second recording. That recording is kept only when the phone link is on. |

**Good to know.** Workouts recorded before this keep their old figure, with uphill and downhill added together. Guest workouts still aren't recorded.

**Can it move the belt or the deck?** No.

**Tested on.** Unit tests, and the summary screen in a desktop browser. Not yet on a treadmill.

## 3D treadmill view for the simulator

Added in [#1](https://github.com/AEngineer85/strideApp/pull/1). How to use it: [tools/treadmill-view](../tools/treadmill-view/README.md).

**What it does.** Draws a 3D treadmill in a browser window on your computer, doing what STRIDE's simulator is doing: the belt runs at the simulated speed, the deck tilts to the simulated incline, and the safety key disappears when it's pulled. It needs the simulator build, or can play a demo with made-up numbers.

**Where you see it.** On the computer only. It isn't part of the app that goes on the treadmill.

**What it saves.** Nothing.

**Good to know.** The belt's size and speed and the deck's angle are to scale. The rest of the machine, including the console's screen size, is drawn by eye. Blank numbers mean the simulator can't be heard, not that the belt has stopped.

**Can it move the belt or the deck?** No. It only reads the simulator's state, and refuses anything not marked as simulated.

**Tested on.** Unit tests, and a desktop browser against a stand-in for the simulator. It has been opened beside the real simulator on a Mac, but nobody has confirmed yet that it follows a workout there.

## Your own heart rate zones

Added in [#5](https://github.com/AEngineer85/strideApp/pull/5).

**What it does.** Each person can set their own five heart rate zones, and the zone they're in now is shown beside their heart rate. Before, zones were always estimated from age, and only appeared on the summary.

**Setting them.** In **Settings > Who works out**, press a name and then EDIT ZONES. Zones can come from your age, from a maximum heart rate you've measured, or from limits you choose. You set where each zone starts, and it ends where the next one begins.

**Where you see it.** All seven interfaces show it beside your heart rate during a workout, and beside your average and peak on the summary. The label reads "Z4 Hard", or just "Z4" where space is tight. Below zone 1 it reads "Below Z1", or "<Z1". Guests, and anyone without zones, see their heart rate with no label.

**The coach.** What it says about working hard or taking it easy now follows your zones. It only ever suggests a pace.

**What it saves.** Per person, in the console's own settings:

| | |
|---|---|
| `zone_mode` | `age`, `max` or `own`. |
| `hr_max` | The maximum heart rate you entered, in bpm, or 0. |
| `own_zones` | The five heart rates your own zones start at. |

**Good to know.** If you'd already set an age, your zones are the same as before until you change them. Changing your zones doesn't change workouts you've already done. This is general guidance, not medical advice.

**Can it move the belt or the deck?** No.

**Tested on.** Unit tests, and all seven interfaces and the zone editor in a desktop browser with made-up readings. Not yet in the simulator, with a real strap or on a treadmill.

## Updates over wifi

Added in [#15](https://github.com/AEngineer85/strideApp/pull/15). How new versions are published: [RELEASING.md](RELEASING.md).

**What it does.** The treadmill looks for a new version once a day over wifi, and tells you when there is one. Press UPDATE and it downloads, checks and installs it, then STRIDE opens again by itself. Nothing installs unless you ask, and Android asks you to confirm each time.

**Where you see it.** An "Update available" button on the home screen of all seven interfaces, and a card in **Settings > About** with what's new. Changes to how the belt or deck moves are marked there.

**When it waits.** UPDATE works only from the home screen, with no workout open and with the treadmill reporting that the belt and the deck have been still for 10 seconds. While an update is running, STRIDE won't start a workout or move the deck. If the belt moves, the update stops.

**What it refuses.** Before Android sees the file, STRIDE checks that it is complete, is STRIDE and not the simulator, is newer than what's installed, and is signed with the same key. Downloads come only from GitHub, over a secure connection.

**What it saves.** In the console's own settings:

| | |
|---|---|
| `update_check` | Whether to look once a day. On unless you turn it off. |
| `updated_to`, `updated_moves` | The version just installed, and whether it changed the belt or deck, until you press GOT IT. |

**What it sends.** An ordinary web request to GitHub, which sees your internet address as any website does. Nothing about you, your workouts or your treadmill.

**Good to know.** The first version with this in it has to be installed from a computer, and every version has to be signed with the same key. Our version numbers start at 1.1.0 (1001), well above the original project's, so the two can't be confused. Builds you make yourself don't look for updates.

**Can it move the belt or the deck?** No. But installing closes STRIDE, and on a Gen 6 or earlier motor board a moving belt can keep going without it. STRIDE notices a belt that starts by itself only after about 2 metres of movement, because the motor board doesn't report its speed then. That's why it waits for a still belt, and asks you to step off and take out the safety key.

**Tested on.** Unit tests, all seven interfaces in a desktop browser, and real updates in an Android 9 emulator with the simulator's pretend board. There, a full update reopened STRIDE with its data kept. A damaged file, another app and a file signed with a different key were refused, and a belt that started moving called the update off. Not yet on a treadmill, and not on Android 7 or 13. The workflow that publishes releases hasn't run yet.
