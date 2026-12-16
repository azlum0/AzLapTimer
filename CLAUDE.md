# Az Lap Timer

A predictive lap timer for sim racing on a Spotify Car Thing running [bridgething](https://bridgething.com). The repo is a bun workspace in the shape bridgething's scaffolder produces: one app, `apps/lap-timer`, plus the pipeline that publishes it as a store catalog on GitHub Pages.

The README is for people using it. This file is for working on it.

## Layout

```text
apps/lap-timer/
  src/              the screen half: a React page in the Car Thing's kiosk browser
    shared/         code both halves import: engine.ts (lap timing), protocol.ts (messages)
    screens.tsx     every screen and both options pages
    settings.ts     display choices, kept in the device's store
    sleep.tsx       the sleep timer, the backlight dimming, and the black screen
    restart.ts      restarts the Car Thing when the PC stays silent
    animations.ts   loads the moving backgrounds from Assets/
    background.tsx  runs the chosen background on a canvas
    corgi.tsx       the corgi look's drawings, and which one a delta picks
  extension/        the PC half: a Deno process the bridgething desktop app runs
    sources/        one reader per sim
    core.ts         polls the sim, runs the engine, sends frames
    probe.ts        runs the PC half alone, serving a local websocket
  scripts/          push, share, deploy
  test/             bun tests for the engine and the sim readers
Assets/             moving backgrounds: each .ts file exporting `draw` is one
  corgi/            the corgi look's twelve drawings, slowest to fastest
```

`apps/lap-timer/CLAUDE.md` goes deeper on the split between the halves and the rules inside each.

## How it fits together

The extension finds whichever sim is running, reads its shared memory about sixty times a second, turns each reading into a `Sample`, and feeds the `LapEngine`. The engine produces a `Frame` (what the screen draws) about thirty times a second and a `Session` (laps, bests, reference mode) when something changes. Both go to the screen over bridgething's forward surface. The screen sends back `Command`s.

- The extension owns timing state: laps, best laps (stored per sim, track, and car), the reference mode. Restarting it starts the lap list again, which is intended.
- The screen owns how it looks. Its settings live in the device's own store.
- In iRacing the delta shown is the sim's own (`Sample.simDelta`), because drivers compare the screen with the car's dash and two differently built deltas never agree. Other sims get the delta the engine works out from recorded laps. A new sim that publishes its own delta should pass it through the same way.

## Commands

Run from the repo root unless noted.

```sh
bun run dev                             # dev server on :5173, plus the extension under Deno
bun run --cwd apps/lap-timer test       # engine and reader tests
bun run --cwd apps/lap-timer typecheck  # both halves
bun run --cwd apps/lap-timer probe      # the PC half alone; add --demo for made-up laps
bun run push                            # build, install the screen half on the Car Thing
bun run --cwd apps/lap-timer deploy     # push, then swap the extension into the desktop app and restart it
bun run bump lap-timer <patch|minor>  -m "note"   # version, manifest, and changelog together
```

`?demo` on the page runs made-up laps with nothing attached. `?ws=ws://127.0.0.1:8765` feeds it from the probe. `?sleep=5` shortens the three minute sleep timer.

## Checking a change

- Run the tests and the typecheck.
- Look at it. The screen is 800x480 and never resizes; anything visual needs looking at at that size, with demo laps. A demo lap takes about 75 seconds and there is no delta until one is on the board.
- For anything about performance or the device itself, check on the device. Its browser answers the Chrome DevTools protocol at `bridgething.local:9222` over USB, which gives screenshots, key presses, and frame timing without touching the screen. `.claude/skills/bridgething/reference/develop.md` has a working example. For a while after the page reloads the `.local` name is refused; the device's USB address, `10.42.1.42:9222`, keeps answering.
- `ssh root@bridgething.local` gives a shell on the device. The backlight as it really is sits in `/sys/class/backlight/backlight/brightness` (0 to 160), and the brightness setting the device will come back up with in `/var/lib/bridgething/state/als.json`.
- A dev server pointed at a connected Car Thing shares that device's settings store. Changing display options in the browser changes them on the real device.
- Running the dev server while the desktop app is also running the extension gives the screen two sets of frames. Use the built app served as static files, or the probe, to look at things without a second extension.

Only iRacing has been driven with. The Le Mans Ultimate, Automobilista 2, and RaceRoom readers are written from each sim's published layout and tested against made-up buffers.

## Deploying

A screen-only change needs `bun run push`. A change under `extension/` or `src/shared/` needs `deploy`, which restarts the extension.

The desktop app only takes an extension from a zip installed through its own window (`bun run share` makes the zip). `deploy` writes over the copy it unpacked, so the desktop app's label keeps the version of the last zip while running the new code.

## The device

Listen with `keydown` and `wheel` handlers on `window`.

| Control      | Event                                 |
| ------------ | ------------------------------------- |
| Preset 1-4   | `keydown` key `"1"` `"2"` `"3"` `"4"` |
| Mode         | `keydown` key `"m"`                   |
| Back         | `keydown` key `"Escape"`              |
| Rotary wheel | `wheel` with horizontal `deltaX`      |
| Touch        | pointer and touch events              |

Mode is left alone: the launcher gesture uses it. The device has four cores and about 200 MB of free memory, plays H.264 video with hardware help, and held 60 frames a second with a canvas background drawing 480 images a frame.

The SDK, the extension contract, and the manifest fields are covered by the bridgething skill in `.claude/skills/bridgething/`.

## Sleep

`src/sleep.tsx` holds all of it. The screen sleeps after three minutes with no sim running (the offline and waiting states, never demo laps), or at once from the Sleep now button on the waiting screen. A touch, a button, the dial, or a sim starting wakes it. The tap that wakes it is swallowed by the sleep screen so it does not also turn to the next screen.

Asleep, the backlight is turned down through `client.hardware`, and three things about the device shape how:

- It keeps its brightness setting through a restart. So the setting to go back to is written to the device's store before anything is dimmed, and every start of the app undoes dimming an earlier run left behind. Keep that order: it is what recovers from the power going while asleep.
- In automatic mode a level is only noted, not applied. Dimming sets the level first and then switches to manual, so the screen does not flash on the way down; going back to automatic switches the mode first.
- The sleep level is deliberately not zero. If the device comes back up in another app first, a dim screen can still be used and a dark one cannot.

With no device attached (the dev server, `?demo`) there is no backlight to turn down, so the sleep screen draws its mark fainter instead.

It also follows Az Dashboard's LEDs (2026-12-16, the user: "so that the lap timer can follow suit"). Az Dashboard writes
`asleep`, `sleptAt` and `wokeAt` into the same `theme.json` as the wheel theme; see its `docs/leds.md`, "Shared with
other apps".

- The extension sends each turn once, as a `LedTurn`, and only within ten seconds of its stamp. It shares the PC's clock
  with Az Dashboard, so the stamps can be trusted there and not on the device.
- A turn the screen was not listening for (demo laps, another app in front, the link down, a reload) is never sent
  later, and hello does not carry it. Following a sleep heard late blacked the screen the moment someone pressed Back
  out of demo laps. The screen's own three minutes cover those cases.
- A sleep is followed only when the screen would be allowed to sleep anyway (no sim, no demo laps); a wake always is.

## Restarting a stuck link

`src/restart.ts` restarts the Car Thing when nothing has been heard from the PC for two minutes. The user's Car Thing
sits on a powered hub, so it stays up through a PC restart, and on 2026-12-04 its USB side stopped there: the PC's
firmware reset it and gave it an address at power-on, then Windows never reached it, and the PC saw nothing on that
port until the Car Thing was restarted. The device's own logs (`journalctl -b -1`, kept across boots) showed this.

- The link counts as down while nothing is heard from the extension, the same silence that shows "Waiting for the PC".
  Not `capabilities.available.forward`: with the USB link gone the daemon notices nothing and goes on offering forward
  (seen in a test: no disconnect logged in seven minutes). A crashed extension also looks like this, and a restart
  costs little there.
- The device reopens the app it was showing when it comes back up, so the lap timer returns on its own. The launcher
  is only shown after a restart if someone switched to it first.
- A restart cannot help with the PC off or the desktop app closed, so the waits grow (2, 5, 15, 30, then every 60
  minutes). The count is kept in the device's store across restarts and cleared once the link is seen.
- `?restart=0.1` scales every wait. To try it on the device, drop the link with
  `echo "" > /sys/kernel/config/usb_gadget/bridgething/UDC` over ssh, run detached, with a later
  `echo ff400000.usb > .../UDC` as a fallback in case no restart comes.

## Sim readers

- Each reader takes a plain `DataView`, so it is tested against a buffer. Only `extension/win32.ts` touches FFI.
- Offsets come from `struct()` in `extension/layout.ts`, with fields listed in the order of the sim's own header. When a sim changes its struct, edit the field list, never a number.
- Each reader checks what it finds (a size, a version, an offset the sim publishes) and stands down with a log line if it does not match. Keep that: a wrong offset should mean a sim that is not picked up, never wrong numbers on screen.
- The sims' headers are not in the repo and should not be added. Le Mans Ultimate's and Automobilista 2's ship inside the game installs under `Support/`; Le Mans Ultimate's forbids redistribution.

## Moving backgrounds

Files in `Assets/` are bundled into the app but left out of both tsconfigs on purpose: they are often written by a chat model and should not have to pass the app's strict settings. `Assets/README.md` is the contract. `src/background.tsx` runs them at thirty frames a second and stops one that throws.

## The corgi look

The third choice for the first screen. `src/corgi.tsx` picks one of the twelve drawings in `Assets/corgi/`: asleep when
not on track, waiting when stopped, and otherwise one drawing per tenth of a second of delta, from four tenths down to
half a second up. A drawing stays until the delta is clearly into the next, so it does not flick between two.

- The files sort by name into order of pace, and `corgi.tsx` counts on there being twelve.
- They are 720x480 and drawn at that size, so the device never scales them. The originals are 1536x1024 PNGs of about
  1.5 MB each and are not in the repo; a replacement set needs resizing the same way before it goes in.
- The drawings are not registered with each other, so a change is a quick fade and not a frame of animation.

## The wheel theme

The user's AzDashboards SimHub plugin (`E:\AzDashboards`, `docs/leds.md`) writes the LED theme it shows, usually the
wheel's own colours from ATSR Hub, to `%LOCALAPPDATA%\AzDashboard\theme.json`. Only SimHub can see the wheel's colours,
hence the file. `extension/theme.ts` reads it twice a second and sends a `Theme` message; `src/colours.ts` puts it on
the background and lines, the delta, or both, as the Display page's Wheel theme says.

- The wheel is lit symmetrically, so the theme starts and ends on the same colour. The delta takes the first stop for
  ahead and the stop furthest from it for behind, never the last.
- Reading the file needs the manifest's `env` and `read` permissions. The desktop app grants an extension's permissions
  only when the user confirms them at install or update, so `deploy` alone cannot add one.
- Moving backgrounds draw in the theme themselves: `data.theme` holds `themePalette` (each colour once, in order of first
  appearance, near shades merged), and each file in `Assets/` maps its own colour roles onto it, picking the nearest
  colour, never a mix. Two things were tried and dropped: a `color` blend over the canvas (on the canvas it held the
  device to 15 fps behind line-drawn backgrounds; as a CSS layer it was fast but read as colour laid over stripes) and
  the wheel's colours laid across the screen as they come (one stripe per led).
- Unlit lamps use `lamp-off`, not `edge`: the theme colours lines and edges, and an unlit lamp in a colour looks lit.
- `?theme=800080,ff0000,ff8c00` stands in for a theme in the browser.
- The same file carries the LEDs' sleep, which the screen follows (see Sleep).

## Versions and publishing

- `apps/lap-timer/public/manifest.json` holds the app's `id`. Never change it: the device keys the install and its stored settings on it.
- Move the version with `bun run bump`, never by hand. It writes the manifest and `package.json` together and opens the changelog section.
- Pushing to `main` runs the publish workflow, which adds the version to the catalog on the `gh-pages` branch. A published version is immutable, so a change to the app needs a bump before it reaches `main`, or the check fails.
- `bun run check` is the whole gate and is what CI runs. It calls `zip`, which Windows does not ship, so on Windows it stops after the build; CI on Linux runs it in full.

## Windows

The scaffolded scripts were not Windows-safe. Two are patched here and a re-scaffold would undo it:

- `scripts/push.ts` worked out the project folder from `URL.pathname`, giving `E:\E:\...`. It uses `fileURLToPath` now. The symptom was `ENOENT: uv_spawn 'bun'`, which really meant a working directory that did not exist.
- `scripts/share.ts` named zip entries with backslashes, so the desktop app found no `extension/` folder and reported "extension missing". It joins with `/` now.

The desktop app starts the extension without asking Windows to keep it windowless. `releaseOwnConsole()` in `extension/win32.ts` closes the console window that results.

## Style

- Comments: terse, lowercase, the non-obvious why only, 120 columns, no em dashes. Most code needs none.
- `bun x prettier --write` with the repo's config before committing.
- Sizes and colours that both a utility class and a caller might set go through a prop, because two classes for the same property resolve by stylesheet order.
