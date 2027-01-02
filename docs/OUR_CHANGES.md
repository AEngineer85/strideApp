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

**Tested on.** Unit tests, and a desktop browser against a stand-in for the simulator. Beside the real simulator on a Mac, it showed the same speed and incline as the app during a workout. That was checked from still pictures, not for smoothness.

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

## Noticing that the belt has stopped

Added in [#13](https://github.com/AEngineer85/strideApp/pull/13).

**What it does.** Fixes a fault, also in the original app, where STRIDE could go on believing a stopped belt was moving until it was restarted. It happened when the belt stopped at an unlucky point within a metre, for example after the safety key was pulled. While it lasted, STRIDE kept sending stop commands, didn't level the deck, and recorded that the belt was running unattended.

**How it works now.** Outside a workout, STRIDE decides the belt has stopped once it has gone 4 seconds without adding a metre. At 1.6 km/h (1 mph) a belt adds one every 2.25 seconds.

**What it saves.** Nothing new. The incident log no longer gets these long false entries, but a stop that takes a few seconds can still be recorded as a short one.

**Can it move the belt or the deck?** It adds no commands. STRIDE now stops repeating the stop once the belt is still, and then levels the deck if that was due. Before, the deck could stay tilted.

**Tested on.** Unit tests, including a stop at many different points within a metre. In the simulator's Original interface, the old version got stuck after one of three safety key stops, for 57 seconds and with the deck still tilted. The fixed version cleared in about 4 seconds on all three of its stops, and the deck levelled. Not yet on a treadmill.

## Run history

Added in [#7](https://github.com/AEngineer85/strideApp/pull/7). How to use it is in [USING.md](USING.md#history).

**What it does.** Shows one person's past workouts: a list, how far they went in each of the last ten weeks, and totals for this week, the last 30 days and everything saved. Tap a workout to open its figures. STRIDE already saved these, but there was no screen to see them on.

**Where you see it.** A **HISTORY** button beside BACK, once you've picked your name. It's in all seven interfaces and takes on the look of the one you use.

**What it saves.** Nothing new. It reads the record STRIDE already keeps, which holds the last 750 workouts across everyone.

**Good to know.** Guests have no history, because guest workouts aren't recorded. Workouts under 3 minutes or 300 metres aren't either. One that couldn't be dated says so, and counts in the total but not in any week. If a workout starts while the screen is open, it closes.

**Can it move the belt or the deck?** No.

**Where it came from.** Ported from [1h8fulkat's fork](https://github.com/1h8fulkat/strideApp), which has a history screen with weekly distance. Redrawn here for the seven interfaces.

**Tested on.** Unit tests, and all seven interfaces in a desktop browser with made-up workouts. Not yet on a treadmill.

## Detailed summary

Added in [#9](https://github.com/AEngineer85/strideApp/pull/9). How to use it is in [USING.md](USING.md#afterwards).

**What it does.** Opens up a workout in full:

- **Splits** for each kilometre or mile: time, pace, average heart rate and climb, with the fastest picked out.
- **Heart rate and speed** drawn across the workout, with your time in each zone. A strap that drops out leaves a gap.
- **Recovery**: how far your heart rate fell one and two minutes into the cool-down.
- **VO2 max**, estimated from that workout, and a trend of it on the history screen.

**Where you see it.** **DETAILS** on the summary, and any workout you tap in **HISTORY**. All seven interfaces.

**What it saves.**

| | |
|---|---|
| `runs/<id>.json` | One file for each recorded workout, about 10 KB: a point every 5 seconds (wider on long ones), the splits both ways, and the recovery. Deleted when its workout drops off the end of the history. |
| `id`, `vo2max` | Added to each workout in the history. |
| `resting_hr` | A person's resting heart rate, if they give one in Settings. |

**Good to know.** Splits stop when the cool-down starts. Workouts from before this have no splits or graphs, and say so. A guest can open DETAILS, but nothing is kept.

The VO2 max figure is an estimate from heart rate and the textbook cost of running at that speed and incline. It needs an age, a resting heart rate, and ten steady minutes at 60% or more of the range between resting and maximum. It assumes an average speed of response for your heart. Use it to watch a trend, not as a measurement.

**Can it move the belt or the deck?** No.

**Where it came from.** The splits, recovery, trace and VO2 max code is [1h8fulkat's](https://github.com/1h8fulkat/strideApp), with its tests. Their version also learns how quickly each person's heart responds, which this doesn't have. The screens were redrawn for the seven interfaces.

**Tested on.** Unit tests, including made-up runs with a known VO2 max, and all seven interfaces in a desktop browser with made-up workouts. Not yet on a treadmill, and not yet with a real strap.

## Belt still moving alarm

Added in [#10](https://github.com/AEngineer85/strideApp/pull/10). What to do when you see it is in [SAFETY.md](../SAFETY.md#if-something-goes-wrong).

**What it does.** Fills the screen with a red warning when the belt is moving and shouldn't be. It shows the belt's speed and tells you to pull the safety key, then step off. It clears when the belt stops.

STRIDE already told a belt like this to stop, over and over, but only wrote it in a log and told Home Assistant. Now you can see it.

**Where you see it.** Over any screen outside a workout, including Settings, and the sleep screen, which it wakes. All seven interfaces. (Until [#15](https://github.com/AEngineer85/strideApp/pull/15) it was hidden behind Settings.)

**What it saves.** Nothing new. It still adds a line to the incident log.

**Good to know.**

- It waits 5 to 12 seconds after a stop, longer the faster you were going, because a belt takes time to run down. If no workout came before it, it shows as soon as STRIDE sees the belt move.
- The Home Assistant alert and the incident log now wait the same time. They used to start straight away, so an ordinary stop could be logged as an emergency.
- It's only a warning, and it needs STRIDE running and talking to the treadmill. **The safety key is still the emergency stop.**

**Can it move the belt or the deck?** No. The commands that stop the belt are the same ones, sent just as soon and just as often.

**Where it came from.** The alarm is [1h8fulkat's](https://github.com/1h8fulkat/strideApp). Waiting for the belt to run down was [Scott-Ain's](https://github.com/Scott-Ain/strideApp) idea, which 1h8fulkat built on. Here the wait is 2 seconds longer and pressing STOP again doesn't restart it.

**Tested on.** Unit tests for when it shows, and all seven interfaces in a desktop browser with a pretend runaway, and the simulator. With its pretend belt stuck at 5 km/h after PAUSE, the warning came up after about 9 seconds and cleared about 5 seconds after the belt stopped. It stayed away after three ordinary stops. It needs the fix in [#13](https://github.com/AEngineer85/strideApp/pull/13): without it, the warning stayed up over a belt that had stopped. Not yet on a treadmill.

## Race your best on a route

Added in [#11](https://github.com/AEngineer85/strideApp/pull/11). How to use it is in [USING.md](USING.md#race-your-best).

**What it does.** Keeps your fastest time on each route. Next time you run it, the workout screen shows how far ahead of that you are, or how far behind. The summary says whether you beat it.

**Where you see it.** On the workout screen during a route, and with the achievements on the summary. All seven interfaces.

**What it saves.** `route_bests.json`: for each person and route, the time at every 100 m, the finish time and the distance.

**Good to know.**

- The first time you finish a route sets the time to beat, so nothing shows until the second. Runs from before this don't count.
- Only a finished route counts. Pauses don't count against you.
- There-and-back is kept apart from one way.
- If a route comes back a different length, its best starts again.
- Guests don't have one.

**Can it move the belt or the deck?** No.

**Where it came from.** [1h8fulkat's fork](https://github.com/1h8fulkat/strideApp), with its tests. The check on a route's length is new, and the line was redrawn for the seven interfaces.

**Tested on.** Unit tests, and all seven interfaces in a desktop browser with made-up times. Not yet on a treadmill.

## Run targets

Added in [#12](https://github.com/AEngineer85/strideApp/pull/12). How to use it is in [USING.md](USING.md#set-a-target).

**What it does.** Ends a manual run for you. Pick a time, a distance or a time of day, and the cool-down starts by itself when you get there.

**Where you see it.** **SET A TARGET**, beside BACK on the screen where you choose Manual or Guided. What's left shows on the workout screen, and turns into a warning for the last 30 seconds or 80 metres. All seven interfaces.

**What it saves.** Nothing.

**Good to know.**

- A time or a distance counts from the end of the warm-up. Pauses don't count.
- A time of day is when the cool-down starts, not when the belt stops. It can arrive during the warm-up.
- If a time of day passes while you're paused, the cool-down starts soon after you press RESUME.
- RESUME during the cool-down carries on with no target.

**Can it move the belt or the deck?** **Yes.** It starts the cool-down without a button press: the belt slows to your warm-up speed, the deck levels, and the belt stops when the cool-down ends. It's the same cool-down as the COOL DOWN button, with the same limits, and it never speeds the belt up. PAUSE, STOP and the safety key work throughout.

**Where it came from.** [1h8fulkat's fork](https://github.com/1h8fulkat/strideApp), with its tests. The screen was redrawn for the seven interfaces.

**Tested on.** Unit tests for when a target is met, and all seven interfaces in a desktop browser. In the simulator, a 1 minute target started the cool-down on time. Not yet on a treadmill: try it on an empty belt first.

## Timed intervals

Added in [#14](https://github.com/AEngineer85/strideApp/pull/14). How to use it is in [USING.md](USING.md#timed-intervals).

**What it does.** Runs an interval workout for you, changing the belt speed and the incline at the start of every phase. Three are included, and you can build your own: name each phase, set its time, speed and incline, and repeat a group of them for as many rounds as you like. A phase can also change speed gradually from start to end.

**Where you see it.** **TIMED INTERVALS**, on the screen where you choose Manual or Guided. During the workout you see the speed that's coming next, which turns into a warning for the last 10 seconds, and a **NEXT PHASE** button. All seven interfaces.

**What it saves.** The workouts you build or edit, in `hiit.json` on the console. Everyone who uses the treadmill shares them.

**Good to know.**

- Speeds and inclines outside your treadmill's range are brought inside it.
- Press SPEED and the belt keeps your speed until the next phase.
- Take the speed down to a stop and the workout pauses, so the next phase can't start the belt again. Press RESUME to carry on.
- After the safety key, RESUME starts at your warm-up speed and stays there until the next phase.
- If the last phase is fast, the normal cool-down follows it. If it's slow, the belt stops.
- A phase can last up to an hour, and a workout up to three.
- The coach doesn't comment on your pace or on taking it easy during these, because the workout sets the speed.
- This is separate from [Intervals](#interval-workout), where you press a button for each change. They don't run together: starting any workout clears the last one.
- The button's label shrinks to fit in Vista and Clay, where it ran into the button's edges.

**Can it move the belt or the deck?** **Yes, both, without a button press.** The speed changes by about 1 km/h every second, and the deck at the rate in your settings. PAUSE, STOP, COOL DOWN and the safety key work throughout.

**Where it came from.** The workouts, the editor and the three presets are from [1h8fulkat's fork](https://github.com/1h8fulkat/strideApp). Speed changes within a phase and skipping to the next one were first in [Scott-Ain's](https://github.com/Scott-Ain/strideApp). Theirs also has phases measured in distance and a faster deck, which this leaves out. The screens were redrawn for the seven interfaces.

**Tested on.** Unit tests, all seven interfaces in a desktop browser, and the simulator's pretend belt: phases, PAUSE and RESUME partway through a change, NEXT PHASE, a speed press, taking the speed to a stop, the safety key, and finishing at speed. Not yet on a treadmill: try it on an empty belt first.

## Simulator, for trying STRIDE without a treadmill

Added in [#2](https://github.com/AEngineer85/strideApp/pull/2). Setup and use are in [SIMULATOR.md](SIMULATOR.md).

**What it does.** A separate version of the app, **STRIDE Simulator**, runs on an Android emulator and talks to a pretend motor board instead of a treadmill. Everything above the board is the real app. A yellow strip above it stands in for the parts that aren't on the screen: the safety key, the console's own stop and speed buttons, and the heart-rate grips.

**Telling the two apart.** `console/stride/check-apk.sh` reads an app file and says whether it's the treadmill or the simulator version. `run.sh` makes the same check before it installs.

**What it saves.** Workouts are saved as usual (Guest workouts aren't), in the simulator's own storage on the emulator. It also reports the pretend belt's speed and incline at `/state` on the emulator, for other programs to read. It takes no commands there.

**Good to know.** The belt and deck respond at rates taken from reviewers' timings of other 1750s, with estimates where nobody has published one; [SIMULATOR.md](SIMULATOR.md#what-it-cant-tell-you) lists each. The calories and the heart rate are made up. Something working here isn't proof that it's safe on a belt.

**Can it move the belt or the deck?** The simulator can't: it has no code that opens a motor board. In the treadmill version the belt and deck commands are unchanged, but the USB code moved to its own folder.

**Tested on.** Unit tests, and a casual workout from start to summary in an Android 9 emulator, in the Original interface. On a Mac, a short run measured the belt and deck responding at the rates in SIMULATOR.md, and the belt stopping when the pretend safety key was pulled. Not yet on a treadmill.

## Interval workout

Added in [#6](https://github.com/AEngineer85/strideApp/pull/6). How to use it is in [USING.md](USING.md#intervals).

**What it does.** A workout with two settings, Rest and Interval. Each has its own speed and incline, and a button that takes the treadmill there. Moving a slider changes nothing on the treadmill; only the button does. There's no timer.

**Where you see it.** **Intervals** is a choice beside Casual and Guided in all seven interfaces, and its screen takes on the look of the one you use. It shows speed, incline, time, distance, climb, calories, heart rate and its zone, how many intervals you've done, and a chart of speed and incline over the workout.

**What it saves.** The workout is recorded like any other, with the name Intervals. Each person's last Rest and Interval settings are kept on the treadmill for next time. Guests' aren't. The number of intervals and where each one started aren't recorded yet.

**Good to know.** The coach doesn't tell you to speed up during a rest, or remark on a changing pace.

**Can it move the belt or the deck?** Yes.

- Pressing **Rest** or **Interval** moves both. The belt gains 1 km/h a second, as RESUME does, and loses 2 km/h a second. The deck moves at your **Incline changes** pace.
- Pressing one during the warm-up ends the warm-up.
- RESUME goes back to the last section you pressed. After the safety key comes out, nothing is remembered and you have to press again.
- Speeds and inclines are kept inside the range your treadmill reports, in the app and not only on the screen.
- While the belt is on its way to a new speed, the treadmill's own speed buttons are overridden, as they already are during RESUME. Once it arrives they work as usual. PAUSE, STOP and the safety key work throughout.

**Tested on.** Unit tests, all seven screens in a desktop browser, and the Original one in an Android 9 emulator with the simulator build: both buttons, a speed past the limit, pausing, the console's own STOP, resuming and the safety key. Not yet on a treadmill.

## Presses close together all count

Added in [#17](https://github.com/AEngineer85/strideApp/pull/17).

**What it does.** Fixes a fault, also in the original app, where pressing two buttons almost together could lose the first one. SPEED then INCLINE moved the deck and left the belt at its old speed. FAN or INCLINE straight after BEGIN could stop the workout from starting the belt. Now speed, incline and fan each keep their own place while they wait for the motor board, so a press only replaces an earlier press of the same button.

**In the interval workouts.** The **Rest** and **Interval** buttons, and the speed changes in timed intervals, were never lost this way, because they don't wait in that queue. But these were, and are fixed too:

- SPEED then INCLINE by hand during either kind of interval.
- A deck step that a SPEED press landed on top of, in intervals, guided workouts and routes.
- BEGIN or RESUME with another button straight after it.
- The last step of a speed change, if the board missed that one message. The belt could stay about 0.2 km/h short.

**Stopping.** PAUSE, STOP and the safety key still go ahead of everything and throw away any speed that was waiting, so an old speed can't come back after a stop. While the belt is easing down, slowing it now goes ahead of other buttons too, so INCLINE or FAN pressed during a gentle stop waits until the belt has been told to stop.

**What it saves.** Nothing.

**Can it move the belt or the deck?** It adds no new movement, but presses that used to be lost now reach the belt and the deck. Each setting goes to the board in its own message, speed first, so one the board refuses can't take another with it. The limits are the same.

**Tested on.** Unit tests, and the simulator on Android 9. SPEED, INCLINE and FAN together lost something 12 times out of 12 before, and 0 out of 12 after. Three of five starts with a press straight after them failed before, and none after. Also tried there: both interval workouts, a run target, PAUSE straight after other presses, RESUME, and the safety key. Not yet on a treadmill, and not on a FitPro 2 (Gen 7) board: try it on an empty belt first.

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
