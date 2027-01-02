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
