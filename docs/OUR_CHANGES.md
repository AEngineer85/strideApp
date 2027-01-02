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

## Noticing that the belt has stopped

Added in [#13](https://github.com/AEngineer85/strideApp/pull/13).

**What it does.** Fixes a fault, also in the original app, where STRIDE could go on believing a stopped belt was moving until it was restarted. It happened when the belt stopped at an unlucky point within a metre, for example after the safety key was pulled. While it lasted, STRIDE kept sending stop commands, didn't level the deck, and recorded that the belt was running unattended.

**How it works now.** Outside a workout, STRIDE decides the belt has stopped once it has gone 4 seconds without adding a metre. At 1.6 km/h (1 mph) a belt adds one every 2.25 seconds.

**What it saves.** Nothing new. The incident log no longer gets these long false entries, but a stop that takes a few seconds can still be recorded as a short one.

**Can it move the belt or the deck?** It adds no commands. STRIDE now stops repeating the stop once the belt is still, and then levels the deck if that was due. Before, the deck could stay tilted.

**Tested on.** Unit tests, including a stop at many different points within a metre. In the simulator's Original interface, the old version got stuck after one of three safety key stops, for 57 seconds and with the deck still tilted. The fixed version cleared in about 4 seconds on all three of its stops, and the deck levelled. Not yet on a treadmill.
