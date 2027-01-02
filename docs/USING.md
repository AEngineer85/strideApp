# Using STRIDE

Everything here is on the treadmill's own screen.

## Start a workout

1. Clip on the safety key.
2. Tap your name, or Guest.
3. Choose a workout. **The belt starts moving straight away.**

| | |
|---|---|
| **Manual** | You set the speed and incline. It opens with a warm-up; press SKIP to go straight in. The screen counts 400 m laps. |
| **Intervals** | Switch between two settings, rest and interval, by pressing a button. [How it works](#intervals). |
| **Guided** | STRIDE moves the incline and suggests a pace. Choose Steady, Rolling hills, Pyramid or The long climb, for 5 to 45 minutes, or OPEN to keep going until you stop. |
| **My routes** | Real hills, from a run you've recorded or one somebody shared. [How to add one](#routes). |

Guest workouts get a summary and aren't recorded.

### Set a target

For a manual run that ends by itself, press **SET A TARGET** instead of choosing a workout. Pick a time, a distance or a time of day, then press **BEGIN**. **The belt starts moving straight away.**

A time or distance counts from the end of your warm-up. When you reach it, **your cool-down starts by itself**. The screen warns you first. Press **RESUME** to keep going, or **STOP** to stop now.

### Timed intervals

**The belt changes speed by itself in these, at every phase.** Try a new one on an empty belt first.

Press **TIMED INTERVALS**, pick a workout and look through its phases. **BEGIN** starts it, and it starts with the first phase instead of a warm-up, so make that one easy.

To change one, press **EDIT**. To build your own, start a new one or **COPY** one that's there. You can name each phase, set its time, speed and incline, and repeat a group for as many rounds as you like.

While it runs, the screen shows the next speed and warns you for the last 10 seconds of each phase. **NEXT PHASE** moves on early. If you change the speed yourself, it stays until the next phase. If you take it down to a stop, the workout pauses.

## Intervals

![The interval workout in Original](screenshots/intervals.webp)

There are two sections, **Rest** and **Interval**. Each has a speed, an incline and a button.

1. Set the speed and incline in each section, with the slider or the **−** and **+**. This doesn't move anything.
2. Press a section's button. **The belt and deck go to that section's settings.**
3. Press the other one to switch. There's no timer: you decide how long each lasts.

- It opens with a warm-up. Pressing either section ends the warm-up and goes there.
- If you change the section you're in, its button turns to **UPDATE**. Nothing happens until you press it.
- The belt gains 1 km/h a second and loses 2, so 5 to 12 km/h takes about 7 seconds. The deck moves at the pace in **Settings → Treadmill → Incline changes**.
- **PAUSE** turns both buttons off. **RESUME** takes you back to the section you were in.
- The chart at the bottom shows your speed and incline so far, with intervals shaded.

STRIDE remembers the last settings each person used. It doesn't keep a guest's.

## Routes

Run the hills from somewhere real. You need the treadmill on Wi-Fi to fetch a route. After that it stays on the treadmill and works without internet.

**Make one**

1. Export a GPX file of a run from Strava, Garmin or anything else that records one.
2. Drop it in at [theidea.works/stride/routes](https://theidea.works/stride/routes/) and give it a name.
3. You get a code, like K7Q-M2P. Give it to anyone you like.

Or pick one from the [community routes](https://theidea.works/stride/routes/community/).

**Add it to your treadmill**

1. Tap your name, then **My routes**, then **ADD OR REMOVE**. It opens the code screen by itself if you have no routes yet.
2. Press the box beside **Enter a code**, type the code and press **DONE**.

**Run it**

1. Tap your name, then **My routes**.
2. Pick a route. The button in its corner takes you out and back, so you finish where you started.
3. Press **BEGIN**. **The belt starts moving straight away.**

![Choosing a route in Clay](screenshots/routes-clay.webp)

The deck follows the route and you set the speed. Hills steeper than 12% up or 3% down are eased, because that's past what most treadmills can tilt.

### Race your best

Finish a route once and STRIDE remembers your time. Run it again and the screen shows how far ahead or behind you are, such as **12 s ahead of best**. One way and there-and-back each have their own best.

### Take a route off

To take a route off, go to **ADD OR REMOVE** and press **REMOVE** twice. The code still works if you want it back.

Your GPS track never leaves your browser. The website keeps the route's name, its hills, and the city if you add one. A route you don't share is deleted from the website after 30 days, and stays on any treadmill that already has it.

## During a workout

- **Speed and incline** change with the buttons on screen. In a guided workout, changing the incline yourself takes it over from the plan.
- **FAN** has three speeds, then AUTO.
- **PAUSE** stops the belt and keeps your workout. **RESUME** takes you back to the pace you were at.
- **COOL DOWN** brings you down to warm-up speed, levels the deck and stops the belt when the time is up. **RESUME** goes back to your workout. **STOP** stops now.

![Cooling down in Daylight](screenshots/cooldown.webp)

## Afterwards

The summary shows your time, distance, calories and climb. Climb counts uphill only, so coming back down doesn't take it away. If you wore a heart rate strap you'll also see your average and peak, and your time in each zone.

![A summary with heart rate zones](screenshots/summary.webp)

Press **DETAILS** for your splits, a graph of your heart rate and speed, how quickly your heart rate recovered, and an estimate of your VO2 max. The estimate needs your age and your resting heart rate, which you add in **Settings → Who works out**.

### History

Tap your name, then **HISTORY**. You'll see your past workouts, your distance each week, and your totals. Tap a workout to open it. Guests don't have one.

## Settings

### Who works out

Add everyone who uses the treadmill. Each person has their own history, and chooses whether they're coached and whether their workouts go to Home Assistant.

**Heart rate zones** are set per person too. Press a name, then EDIT ZONES, and choose one of these:

- **From age** estimates them as 220 minus your age. That can be 10 to 12 bpm out for any one person.
- **From max heart rate** splits a maximum you've measured.
- **My own limits** lets you set the heart rate each of the five zones starts at. Hold a button to move faster.

Once they're set, your zone appears beside your heart rate, such as "Z4 Hard", during a workout and on the summary. Guests have no zones.

![Who works out](screenshots/settings-people.webp)

### Strava

Each person can send their workouts to their own Strava account.

The treadmill and the phone show these steps as you go.

**Once for the treadmill.** This takes about 5 minutes. Someone with a Strava subscription makes a Strava app. There is nothing to install:

1. In **Settings → Who works out**, tap your name, then **LINK STRAVA**. Scan the code with a phone on the same wifi.
2. The phone shows what to enter at [strava.com/settings/api](https://www.strava.com/settings/api), including the Authorization Callback Domain. That is the treadmill's own address, such as `192.168.1.50`.
3. Copy the Client ID and Client Secret from Strava into the phone page and press **Save**. Don't share the secret. The page stays open for 30 minutes.
4. Press **Connect with Strava** and approve, leaving the box about uploading ticked.

**For each person after that.** Tap their name, press **LINK STRAVA**, scan the code with their phone and press **Connect with Strava**. Leave the box about uploading ticked. The treadmill's screen changes to **Linked** by itself.

To link anyone besides the person who made the app, that person first raises its limit at [strava.com/settings/api](https://www.strava.com/settings/api). It can go up to 10 people.

If Strava says the redirect address is invalid, the treadmill's address has probably changed. Open that line on the phone page for two ways round it. Accounts already linked keep working.

**UNLINK** stops sending and removes STRIDE's access. Workouts already on Strava stay there.

### Heart rate

Press SCAN and pick your chest strap. Any strap that uses the standard Bluetooth heart rate service works, including Polar, Garmin, Wahoo and Coospo.

### Treadmill

| | |
|---|---|
| **Warm-up** | 0 to 10 minutes. 0 skips it. |
| **Warm-up speed** | Also the speed a cool-down brings you to. |
| **Red button** | Cool down, or Stop. |
| **Cool-down** | 2, 3 or 5 minutes. |
| **How it stops** | Quick, Gentle or Very gentle. See [SAFETY.md](../SAFETY.md#stopping). |
| **Incline changes** | How quickly the deck moves in a guided workout. |
| **Open circuit lap** | How long before the hills repeat in an OPEN workout. |

![Treadmill settings](screenshots/settings-treadmill.webp)

### Coach

The coach runs on the console and needs no internet. It tells you what hill is coming and how long it lasts, marks each kilometre or mile, notices how your heart rate recovers, and compares you with the last time you did the same workout. It never changes your speed.

Choose how much it talks (Sparing, Normal or Chatty) and how it sounds (Supportive, Drill sergeant, Data nerd or Zen). To hear it out loud, set up [the Home Assistant voice](INSTALL.md#part-2-home-assistant-optional).

![Coach settings](screenshots/settings-coach.webp)

### My routes

Add a route by its code, or take one off. [More about routes](#routes).

### Interface

Seven to choose from. The treadmill behaves the same in all of them. [See each one](GALLERY.md).

### Display

Kilometres or miles, 12 or 24 hour clock, brightness, and how long before the screen sleeps. Tap to wake it.

### Home Assistant

Your MQTT broker's details, and a Test button. [The install guide](INSTALL.md#part-2-home-assistant-optional) covers the rest.

### About

Your version, your motor board, and updates.

## Updating STRIDE

The treadmill looks for a new version once a day when it's on wifi. When there is one, **Update available** appears on the home screen.

1. Press **Update available** and read what's new. Anything that changes how the belt or the deck moves is marked.
2. Press **UPDATE**. Step off the belt and take out the safety key while it downloads.
3. Android asks if you want to install it. Press **INSTALL**.
4. STRIDE closes and opens again by itself. Your people, settings and workouts stay.

If the new version changes how the belt or the deck moves, try it with nobody on the belt first.

**The first time**, Android needs to allow STRIDE to install apps. Press **ALLOW**, turn it on, and come back.

**If UPDATE isn't there**, the card says why. Usually a workout is open, or the belt or deck has only just stopped.

**If it doesn't work**, the card says what went wrong and you stay on the version you have. A wrong date on the console is a common cause, because secure downloads need the right one.

To look straight away, go to **Settings > About** and press **CHECK**. To stop it looking, turn off **Check for updates** there.

## Zwift and other fitness apps

STRIDE shows up over Bluetooth as a standard fitness treadmill (FTMS). Pair with it from Zwift, Kinomap or anything else that supports one. The app sees your speed and incline. It can't change them.

Some consoles can't advertise over Bluetooth, and won't appear.
