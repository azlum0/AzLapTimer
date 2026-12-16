# lap-timer

## 0.19.0

With the Az Dashboard SimHub plugin on the PC, the screen now goes to sleep when Az Dashboard's LEDs do, and wakes when they wake. A sleep is only followed while no sim is running and no demo laps are on, as before, and one that happened while the screen was showing something else is left to the usual three minute timer. Needs Az Dashboard with LED sleep in its theme.json.

## 0.18.2

The lap timer picks up a new wheel theme within half a second, instead of up to two seconds.

## 0.18.1

With the wheel theme on the background, every moving background now draws in your wheel's colours itself, each colour once, instead of having a colour laid over it. A plain background stays plain. Backgrounds hold their full frame rate with the theme on, and unlit Racelogic lamps stay grey instead of taking the theme's colour.

## 0.18.0

Wheel theme: with the Az Dashboard SimHub plugin on the PC, the screen can follow the colours on your wheel (from ATSR Hub) or the LED theme picked there. On the Display page, put it on the background and lines, on the delta (the theme's first colour for ahead, the one furthest from it for behind), or on both. Moving backgrounds are recoloured into the theme; a plain one gets a glow from the bottom edge. The PC half now reads one more file, `AzDashboard\theme.json` in your local app data, so the desktop app asks to confirm that.

## 0.17.0

A Car Thing that stays powered through a PC restart can lose its USB link for good, leaving "Waiting for the PC" until it is unplugged. The lap timer now restarts the Car Thing after two minutes without hearing from the PC, shows a countdown on the waiting screen, and comes straight back into the lap timer. If the PC is really off, the waits between tries grow, up to once an hour.

## 0.16.1

A sim that closes while SimHub or another reader keeps its shared memory open no longer leaves the screen stuck mid-lap: after five still seconds it shows as stopped, and after a minute it is let go so the screen can sleep.

## 0.16.0

Corgi first screen: a cartoon corgi in a GT3 that dozes off track, cruises when level with the reference lap, and drives harder with every tenth gained.

## 0.15.0

Nebula background: violet, magenta and yellow gas drifting past stars.

## 0.14.1

Back on the first screen leaves demo laps.

## 0.14.0

Sleep turns the backlight right down and restores it on waking. A Sleep now button on the waiting screen.

## 0.13.1

Rosso background redone as a rippling red flag with a yellow band and a white pinstripe.

## 0.13.0

Rosso background: a racing-red glow around the edges with red, yellow, and white streaks rushing outward.

## 0.12.0

Navy and red background: a navy field, a slanting red glow, a low yellow sun, and red and yellow dashes charging across.

## 0.11.0

Silver and teal background: two twisting ribbons of fine flowing lines.

## 0.10.0

Blue and yellow background: slanted livery bands sweeping across the screen.

## 0.9.0

Flame background: fire in red, orange, and yellow rising from the foot of the screen, with embers.

## 0.8.2

Aurora background rewritten: curtains of fine vertical rays with a bright lower edge fading up into violet, over a few stars.

## 0.8.1

Aurora background redrawn as four wide, drifting curtains.

## 0.8.0

Display options come first. Backgrounds are a list, loaded from the Assets folder: Aurora added beside Streaks. LED sensitivity and lap hold time moved to the Timing page.

## 0.7.0

Delta colour and the moving background now work on the Racelogic screen. A moving background takes over from the screen-filling delta colours and the digits carry the colour. Delta colour can be turned off.

## 0.6.0

Moving background option: an animation behind the timing screens, drawn by src/animation.ts so a custom one can be dropped in. Speed units moved to the Timing page.

## 0.5.0

Sleep after three minutes with no sim running: a black screen with a small Az mark, woken by a tap, a button, the dial, or a sim starting.

## 0.4.0

Racelogic look for the first screen: six lamps, condensed numerals, speed alongside, delta-T bar. Gradient delta colour that blends between the two colours as the gap changes. Twelve colour schemes.

## 0.3.0

iRacing: show the sim's own delta, so the numbers match the car's dash and overlays; laps with an incident no longer count as a best; fix the car not being identified when it held the session's fastest lap.

## 0.2.2

Close the empty console window Windows opens when the desktop app starts the extension.

## 0.2.1

Package the zip with forward-slash paths so the desktop app finds the extension when built on Windows.

## 0.2.0

Display options page: six colour schemes, full-screen delta colour, LED sensitivity, lap hold time. Larger labels and secondary numbers. Options split into Timing and Display pages.

## 0.1.0

First release.
