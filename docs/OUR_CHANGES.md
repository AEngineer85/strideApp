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
| `elevationM` | Height in metres relative to the start, in the second-by-second recording. That recording is kept only when the phone link is on, or until Strava has it for someone who has [linked Strava](#strava-for-each-person). |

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

## Strava, for each person

Added in [#8](https://github.com/AEngineer85/strideApp/pull/8).

**What it does.** Anyone on the treadmill can link their own Strava account. After that, their workouts go to Strava when they finish, with distance, time, calories, heart rate and the climb from the incline.

**Where you see it.** **Settings → Who works out**, then tap a name. The first time, the treadmill's screen and the phone page walk you through making the Strava app and linking it, step by step. The same steps are in [USING.md](USING.md#strava).

**What it sends.** One file per workout, with a point for each second: time, distance, height, and heart rate if there was one. It goes up as an indoor Run or Walk, depending on whether most of the distance was at 7.5 km/h (4.7 mph) or faster. STRIDE only asks Strava for permission to add workouts, so it can't read anyone's activities. Strava works out its own climb from the heights and may show a different figure, so the treadmill's figure is also in the description.

**What it saves.** The Strava app's ID and secret, and each person's Strava sign-in tokens, in STRIDE's private storage on the console. They are never in this repo or in a build, and the settings page is never given them. A workout waits on the console until Strava has it, so no wifi or a restart only delays it. The newest 30 are kept waiting.

**What doesn't go.** Guest workouts, workouts under 3 minutes or 300 metres, workouts from before the account was linked, and any workout that started and ended before the console knew the date and was then switched off.

**Good to know.**

- Linking opens a small page on your home wifi for up to 15 minutes, at an address with a random code in it. It isn't encrypted, so link on your own wifi.
- Strava needs its own developer app for this, and the person who makes it needs a Strava subscription. It starts out linked to that person only. They can raise it to 10 people in Strava's settings.
- The simulator marks its uploads "Simulator test" and asks Strava to make them visible only to you.
- Strava is moving its API to a new address and [retires the old one on 1 June 2027](https://communityhub.strava.com/insider-journal-9/an-update-to-our-developer-program-13428). `API` in `StravaApi.kt` has to change before then.

**Can it move the belt or the deck?** No. It is handed a workout after the workout has ended.

**Tested on.** Unit tests, the settings screen in all seven interfaces in a desktop browser, and one whole workout in the simulator on Android 9: linked, recorded, kept while Strava was unreachable, then sent. All of that was against a pretend Strava. Not yet with a real Strava account, and not yet on a treadmill.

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
