# User Guide — DFRobot Maqueen Lite Digital Twin *(v1.3)*

> **Status:** **v1.3 Release** (Adds **Local-First Gamification & Progression** — 5 Skill Tracks, 3-Star Mastery `★☆☆`–`★★★` + Realistic Shield, Kind Daily Streaks with 2 automatic rest days/week + Weekly Builder Streaks, 12-week Coding Activity Heatmap, 10 Milestone Badges, Builder Rank XP, and Portable `.json` Progress Backup — on top of v1.2 Challenge Mode & v1.1 Paper Lab studio workbench).  
> **Audience:** Students, parents, and educators using the simulator for hands-on MicroPython robotics experiments.  
> **Last updated:** 2027-01-01

---

## 1. Getting Started (Running Locally)

1. Start the local workbench from the project folder:
   ```bash
   npm run dev
   ```
2. Open **http://localhost:5173/** in a modern browser (Chrome, Edge, Safari, or Firefox).
3. Everything runs **100% locally in your browser** — no login, no internet server, and your projects save automatically in your browser's local storage.

---

## 2. Guided Screen Tour

The workbench opens in a **spacious 2-pane desktop layout** (Code + Console on the left, wide 2D Driving Arena on the right) underneath a single calm top control bar — with the **Hardware Dashboard** tucked cleanly into a right-edge push-drawer (`◀ Hardware`) that dynamically resizes Code & Arena side-by-side when opened so nothing is ever covered:

### A. Top Control Bar
- **Project Name:** Click to rename your current project before saving or exporting.
- **Playback & Debugger Controls:**
  - **`Run` / `Pause` / `Resume`:** Runs `main.py` inside real MicroPython. Pause freezes time cleanly so you can inspect pins, lights, robot position, and sensor values.
  - **`Step` (Single-Step Debugger):** Starts paused on the first executable line when Idle, or advances **one Python statement/branch at a time** when Paused — highlighting the exact active line in amber in the editor while every motor, LED, and sensor updates step-by-step!
  - **`Stop`:** Stops execution immediately — even if your code has an infinite `while True:` loop — while still running `finally:` safety cleanup blocks.
  - **`Reset`:** Resets virtual time, robot pose, LEDs, motors, and sensor test values to defaults without erasing your code or hardware configuration.
- **Speed Selector (`0.25×`, `0.5×`, `1×`, `2×`, `4×`):** Slow down fast maneuvers to study sensor decisions, or fast-forward long tracks.
- **Virtual Clock (`00:00.000`) & Status Pill (`Ready` / `Running` / `Paused` / `Stopped` / `Error`):** Shows exact simulated time synchronized with `sleep()` and `running_time()`.
- **`Progress` Pill (`★ X/51` + `🔥 Nd`) *(v1.3)*:** Opens the **Builder Progress & Streaks** dashboard across 3 clean tabs:
  - **Skill Tracks (5):** Organizes all 17 missions into 5 progressive tracks (*micro:bit Foundations → Lights, Sound & Servos → Motors & Kinematics → Smart Sensors & IR → Autonomous Robotics*) with 3-star ratings (`★☆☆` Solution, `★★☆` Challenge with hints, `★★★` Solo Master with 0 hints), Realistic Physics shields, and 1-click **`Start` / `Try 3★`** launchers.
  - **Streaks & Activity:** Tracks your **Kind Daily Streak** (running any MicroPython program counts as an active day, with **2 automatic rest days per Mon–Sun week** built in!), **Weekly Builder Streak**, **Builder Rank & XP**, and a **12-Week Coding Activity Heatmap**.
  - **Badges & Backup:** Displays all **10 Milestone Badges** (`First Spark`, `Challenge Accepted`, `Solo Solver`, `Raw Metal Engineer`, `Line Whisperer`, `Maze Runner`, `Real-World Driver`, `Modular Coder`, `Steady Builder`, `Maqueen Master`) plus **Export Progress (`.json`)**, non-destructive **Import & Merge (`.json`)**, and guarded **Reset Progress**.
- **`Missions`:** Opens the **Guided MicroPython Missions** catalog (`17` missions with completion counter, total `★ X/51` pill & per-mission star badges). Clicking **`Start Challenge`** loads the mission in **Challenge Mode** (default!) with `# TODO:` starter code, 3-tier hints, and live goal checkmarks; **`Run Solution`** runs the full working reference program, and **`QR Link (?m=…)` / `Solution Link`** copies permanent deep-links.
- **`Learn ▾` Menu (Always Accessible for New & Returning Users):**
  - **Hardware & MicroPython 101 Explorer:** Interactive clickable diagrams of **BBC micro:bit V2 ("The Brain")** and **DFRobot Maqueen Lite 4.2 ("The Body")** + **MicroPython Quick Reference** cheat sheet — click any component for a plain-English explanation and 1-click **"Try in Simulator"** live snippet.
  - **Guided Tour 101 (6 Steps):** Quick 60-second spotlight overview of the main panes.
  - **Workbench 102: Power Tools Tour (User-Triggered Only):** Optional 5-step deep dive into multi-file modules, Single-Step debugging, `Charts`/`Pins`/`I2C`/`Events`, live `Edit Arena` tools, `IR & Config`, `V2 Sensors`, and `.hex` flashing.
  - **Watch 5-Second Live Preview:** Runs a quick visual showcase driving Maqueen, glowing RGB LEDs, and sweeping Servo `S1`.
  - **Reopen Welcome Splash Screen:** Reopens the clean 2-choice startup screen anytime.
- **`Project ▾` Menu:** Consolidates **Save Project Locally**, **Export `.hex` for Real micro:bit V2** (offline bundling `main.py`, custom `.py` modules, and built-in `maqueen.py`), **Hardware & API Compatibility Matrix**, and your **Saved Projects (`N`)** list.
- **Hardware Drawer Toggle (Sidebar Icon):** Smoothly opens or tucks away the right Hardware Dashboard pane (dynamically resizing Code & Arena side-by-side).
- **Theme Switcher (`☾` / `☀`):** Switch anytime between **`Paper Lab` (Light, default)** — a calm warm-linen architectural desk theme — and **`Night Lab` (Dark)**, remembered in your browser.
- **Speaker Mute Toggle (far right):** Mutes or unmutes synthesized sound from both the micro:bit V2 speaker and Maqueen `P0` buzzer. *(Hover over any button in the app for a quick plain-English description!)*

### B. Left Pane — Mission Companion Strip *(v1.2)*, Multi-File Editor & Live Inspector
- **Mission Companion Strip (Shown When a Guided Mission Is Active):**
  - **Goals Checklist (`Goals 0/3` → `3/3 ✓`):** Live checkmarks verified against real simulated motors, LEDs, buzzer, servos, sensors, and 2D Arena physics — *any* valid MicroPython solution (using `maqueen.py` OR raw `i2c.write`/GPIO) passes!
  - **Progressive 3-Tier Hints (`Hints 0/3`):** Unlock hints one step at a time when stuck (*Hint 1: Concept → Hint 2: MicroPython API → Hint 3: Code Structure*).
  - **Safe `Challenge` ↔ `Solution` Toggle:** Peeking at the full working **Solution** shows a gentle confirmation and keeps your own Challenge code saved per mission in your browser — switching back to **`Challenge`** restores your exact typed code untouched! Use **`Reset Starter`** anytime for a fresh `# TODO:` slate.
  - **Completion Banner:** Turning all goals green shows **`Mission Complete!`** with your earned star rating (`★★★ Solo Master!`, `★★☆ Challenge Builder!`, or `★☆☆ Solution Explorer!`), a **`Realistic`** shield badge when passed in Realistic mode, a 1-click **`Next: M…`** shortcut, and live star updates across **`Missions`** and **`Progress`**.
- **Code Editor (Top):**
  - **File Tabs (`main.py` + `+ New Module`):** `main.py` is the entry file. Click **`+ New Module`** to create your own reusable Python libraries (e.g., `my_drive.py`) and use standard `import my_drive`. Creating `maqueen.py` cleanly overrides the built-in library with an amber **`custom`** badge.
  - **Live Line Highlighting:** Highlights the executing line in blue, the paused/single-step line in amber, and flashes green when you jump from a hardware log!
  - **`Import` / `Export .py`:** Load `.py` files from your computer or download the currently open file.
  - Syntax highlighting, line numbers, independent Undo/Redo history per file tab, and autocomplete for `microbit` and `maqueen` functions.
- **Live Inspector Drawer (Bottom):**
  - **`Console`:** Displays all `print(...)` output with timestamps (`[0.000s]`) plus full Python error tracebacks. Unread output shows a blue **`+N`** badge, and errors auto-focus `Console`.
  - **`Charts` (Live Telemetry):** Real-time strip charts plotting **Left/Right Motor Commanded PWM vs. Actual Wheel Speed** (great for visualizing Realistic Mode's `65 ms` inertia lag and deadzone!) and **HC-SR04 Ultrasonic Distance + `P13`/`P14` Line Triggers**.
  - **`Pins` (`P0–P20`):** Live electrical state of all 21 micro:bit V2 edge pins (mode, digital `0`/`1`, analog/PWM `0–1023`).
  - **`I2C`:** Live log of every `i2c.init()`, `i2c.scan()`, `i2c.write()`, and `i2c.read()` call with raw hex bytes, plain-English Maqueen decoding, and **clickable `file:line` badges** that jump straight to the exact Python line!
  - **`Events`:** System lifecycle messages, collisions, IR remote commands, radio messages, physics mode switches, and pin-conflict warnings — each with clickable `file:line` jump links.

### C. Center Pane — Live 2D Robot Driving Arena & Environment Builder *(Phases 3 & 4)*
Watch your Maqueen Lite drive on a true-scale **120 cm × 80 cm** tabletop arena (`1 grid = 10 cm`), powered strictly by your motor commands — and edit tracks or drag obstacles even **while your code is running**!
- **Row 1 — Course, Physics & Sensor Controls:**
  - **Course Selector (6 Built-in Courses + Your Saved Custom Courses):**
    1. `Open Practice Area`
    2. `Straight Line-Following Track`
    3. `Curved Line-Following Track`
    4. `Obstacle Avoidance Course`
    5. `Corridor Maze` (with bottom-right matte-black goal ring!)
    6. `Multi-Object Navigation Course`
  - **`Ideal` ↔ `Realistic` Physics Toggle (Works Live Mid-Run!):** Switch anytime between crisp Ideal physics and Realistic Maqueen physics (`PWM < 32` deadzone, `65 ms` lag, `4.2 V`, slight L/R drift, deterministic ultrasonic noise).
  - **`Trail`**, **`Start`**, & **`Edit Arena`:** Toggle the blue trajectory path, snap the robot back to its starting marker (works live mid-run!), or click **`Edit Arena`** to expand the interactive track builder strip on demand (kept collapsed by default for a calm workspace!).
- **Row 2 (Expandable via `Edit Arena`) — Interactive Environment Builder & Sensor Source Strip *(Phase 4 & v1.1)*:**
  - **`Live Sensors` ↔ `Manual Bench` Toggle:** Switch between real 2D floor/obstacle sampling and right-panel manual bench overrides.
  - **`Move`:** Click any obstacle to select it (sky-blue highlight + resize handle), drag to move it **even while the robot is driving**, drag the corner/edge handle to resize it, or press `Delete`/`Backspace` (or click **`Delete`**) to remove it.
  - **`Tape` & `Erase`:** Paint matte-black line-following tape (`16 / 22 / 34 / 48 mm` widths) or erase back to white directly on the floor — `P13`/`P14` sensors detect new tape within 2 ms!
  - **`+ Block` & `+ Pillar`:** Click anywhere on the arena to drop rectangular walls/blocks or circular pillars (even live mid-run!).
  - **`Start`:** Click and drag on the arena to place the green starting circle and aim the robot's initial heading arrow.
  - **`Undo`**, **`Clear Tape`**, **`Reset Course`**, **`Save`**, and **JSON Import/Export** buttons: Save your custom tracks locally in the browser (they appear under `Saved Custom Courses` with a `★`) or export/import `.arena.json` files!
- **2D Arena Canvas:**
  - **Top-Down Maqueen Lite 4.2 Robot:** Shows animated wheel treads driven by real wheel rotation, glowing red front headlight beams (`P8`/`P12`), 4 glowing RGB underglow halos (`P15`), Servo `S1` arm, collision flash halo, and live **`P13`/`P14` IR sensor spots** (amber ring on black tape `0`, sky-blue ring on white floor `1`).
  - **Translucent `±15°` Ultrasonic Cone:** Displays the live 9-ray HC-SR04 sound beam bouncing off obstacles and walls with a floating distance pill (`cm`).
- **Live Telemetry Strip (Bottom):** Real-time `(X, Y)` position in cm, compass heading (`0°–359°`, coupled live to `compass.heading()`), speed (`cm/s`), total distance driven (`Dist`), live `L`/`R` line sensor bits, ultrasonic distance, and collision counter (`Hits`).

### D. Right Push-Drawer — Live Hardware Dashboard *(Dynamic Resize, Zero Overlap)*
On your first visit (after closing the Welcome splash), the Hardware Dashboard gently **peeks out side-by-side for ~2.6 seconds** so you immediately know where it lives (hovering inside cancels auto-tuck!) and then glides neatly into a slim vertical **`◀ Hardware`** edge tab on the right — complete with **3 live peripheral activity dots** (red = LEDs/headlights, green = motors spinning, amber = speaker/buzzer).
- **Dynamic Side-by-Side Resize (Nothing Covered!):** Clicking **`◀ Hardware`** (or the top-bar sidebar icon) smoothly widens the Hardware pane (`356 px`) while Code & the 2D Arena dynamically resize beside it so you can see your entire track and hardware at the same time. Click **`▶`** anytime to tuck it back for extra room.
- **Smart Auto-Open:** Loading board-interactive missions or 101 snippets (like **Mission 1: micro:bit Buttons & Display**, **Mission 4: Buzzer `P0`**, **Mission 12: NEC IR Remote** — which opens straight onto the 21-key remote!, or **micro:bit 101** snippets) automatically opens the Hardware pane side-by-side so you never miss the 5×5 LEDs or buttons.

Use the 3 top switcher tabs (`Hardware`, `IR & Config`, `V2 Sensors`) to inspect and interact with every component independently of the 2D Arena — or click the inline **`Explore 101 →`** button right below the tabs anytime to open the interactive Hardware & MicroPython 101 guide directly to the board you're inspecting! The green status dot confirms background `Worker + SAB` real-time execution is active.

#### 1. `Hardware` Tab — Maqueen Lite 4.2 (`ROB0148`) + BBC micro:bit V2
- **Maqueen Lite 4.2 Card:**
  - **`Buzzer P0: ON/OFF` Switch (top-right):** Models the real physical PCB slide switch connecting/disconnecting the onboard passive buzzer from pin `P0`.
  - **Top-Down Electronics Diagram:** Shows `SR04` ultrasonic, `P8`/`P12` red headlights, `P13`/`P14` line sensors, `L`/`R` motor direction outlines, `I2C 0x10 Core V4.2` / `P0` buzzer frequency, and the 4 `P15` RGB LEDs (`0–3`).
  - **Left (`0x00`) & Right (`0x02`) Motor Gauges:** Independent direction (`FWD`/`REV`/`STOP`), PWM bar (`0–255`), and percentage.
  - **Servo `S1` (`0x14`) & `S2` (`0x15`) Dials:** Animated angle indicators (`0°–180°`).
  - **Sensor Readouts / Manual Bench Controls:** Shows a green **`Live Arena`** badge when driven by the 2D Arena; click the badge (or any sensor button) to switch to **`Manual Bench`** overrides for quick bench testing.
- **BBC micro:bit V2 Card:**
  - Clickable **Gold Touch Logo (`pin_logo`)**, **5×5 Red LED Matrix**, **Buttons `A` & `B`**, clickable edge pads (`0`, `1`, `2`), and live **V2 Speaker** frequency bar.

#### 2. `IR & Config` Tab
- **Virtual 21-Key DFRobot NEC IR Remote:** Click any key (`▲`, `▼`, `|<`, `>||`, `>|`, `0–9`, etc.) to transmit a genuine 32-bit NEC pulse train onto pin `P16` — you can even drive your robot live around the 2D Arena with the remote!
- **Maqueen 4.2 Hardware & Expansion Config:** Toggle optional HC-SR04, `P0` Buzzer Switch, Servo `S1`, Servo `S2`, External I2C sensor (`0x48`), and Gravity expansion modules (`P0`–`P2`) live mid-run with instant amber pin-conflict warnings.

#### 3. `V2 Sensors` Tab
- Interactive sliders & presets for micro:bit V2 **Accelerometer** (+ **Shake** button; bumper crashes in the Arena also trigger real accelerometer spikes & `'shake'`!), **Compass** (shows green **`Arena`** badge tracking physical robot heading automatically, or drag to override and click **`Auto`** to restore), **Temperature**, **Ambient Light**, **Microphone Sound Level**, and **Virtual Radio**.

---

## 3. Hands-On Quick-Start Trials

Make sure the **`Console`** tab is selected in the bottom-left pane before starting!

### Phase 5 Debugging Lab, Missions & `.hex` Export Trials (~6 Minutes)

#### Trial D1 — Single-Step Debugging & Source-Line Jump (~2 min)
1. Click **`Missions`** in the top bar, pick **`6. Independent Motors via Raw I2C (No maqueen.py)`**, and click **`Load Code`**.
2. Click **`Step`** (instead of `Run`) — status switches to **`Paused`** and the first executable line highlights in **amber**.
3. Click **`Step`** repeatedly to walk line-by-line through `i2c.init()`, `i2c.write(0x10, bytearray([0, 0, 50]))`, and `i2c.write(0x10, bytearray([2, 0, 20]))` — watch the Left & Right Motor gauges activate on the exact lines that send the I2C bytes! Click **`Resume`** to finish.
4. Open the **`I2C`** tab and click any **`main.py:<line>`** badge — the editor scrolls straight to that Python line and flashes it green!

#### Trial D2 — Live Motor Inertia & Sensor Telemetry Charts (~2 min)
1. Open **`Missions`** and click **`Load & Run Mission`** on **`7. Square Drive Pattern (Ideal vs Realistic)`**.
2. Switch the bottom-left drawer to **`Charts`** — watch the solid PWM command lines and dashed actual wheel-speed lines trace the 4 straight segments and 4 right turns.
3. Flip **`Realistic`** in the Arena toolbar and click **`Run`** again — look closely at the **`Charts`** tab to see the dashed wheel-speed curve lagging behind the solid PWM step (`65 ms` motor inertia)!

#### Trial D3 — Compatibility Matrix & Physical micro:bit V2 `.hex` Export (~2 min)
1. Click the green **Shield (`Compat`)** icon in the top bar to browse full vs. approximated APIs and documented physical limits.
2. Click **`.hex`** in the top bar — a real `~1.3 MB` BBC micro:bit V2 MicroPython `.hex` file downloads locally, with a confirmation toast listing every bundled file (`maqueen.py (built-in), main.py`, plus any custom `.py` modules). Drag that `.hex` straight onto a plugged-in physical `MICROBIT` USB drive to run on real hardware!

---

### Phase 4 Interactive Builder & Maze Trials (~6 Minutes)

#### Trial M1 — Autonomous Corridor Maze Navigator (~2 min)
1. Select **`4. Corridor Maze Navigator (Arena)`** from **`Examples…`** (Arena loads **`5. Corridor Maze`**) and verify **`Ideal`** mode is selected.
2. Set speed to **`2×`** or **`4×`** and click **`Run`** — watch the robot navigate all 4 corridor corners using HC-SR04 wall sensing (`Hits: 0`) and stop with green RGB LEDs and a victory melody when `P13`/`P14` detect the matte-black goal ring!

#### Trial M2 — Live Mid-Run Obstacle Dropping & Dragging (~2 min)
1. Select **`3. Ultrasonic Obstacle Avoidance (Arena)`** and click **`Run`**.
2. **While the robot is actively driving**, click **`+ Block`** or **`+ Pillar`** and drop an obstacle right in front of its translucent blue ultrasonic cone — watch the cone immediately shorten and the robot reverse & steer around your new obstacle live!
3. Click **`Move`**, drag any obstacle out of (or into) the robot's path, or drag its sky-blue corner handle to resize it live! Click **`Stop`**.

#### Trial M3 — Paint Your Own Custom Line Track & Save It (~2 min)
1. Switch the Arena dropdown to **`1. Open Practice Area`** and click **`Tape`** (`22 mm`).
2. Paint a big smooth black loop starting right under the robot's nose (at the green circle), click **`Save`** in the Arena Builder bar to save your track as `"My Custom Loop"`, then load **`2. Black Line Follower (Arena)`**, re-select **`★ My Custom Loop`** from the Arena dropdown, and click **`Run`** to watch the robot follow your hand-painted track!

---

### Phase 3 Arena Trials (~8 Minutes)

#### Trial A — Square Drive Pattern & Ideal vs. Realistic Physics (~2 min)
1. Select **`1. Square Drive Pattern (Arena)`** from **`Examples…`** (Arena loads **`Open Practice Area`**) and make sure **`Ideal`** physics is active.
2. Click **`Run`** — watch the robot draw a crisp 4-sided square returning almost exactly to its green starting circle (`Final heading = 90 deg`, `Dist ≈ 97.7 cm`, `Hits: 0`).
3. Now click **`Realistic`** in the Arena toolbar and click **`Run`** again — notice how motor inertia lag (`65 ms`), lower battery speed (`4.2 V`), and slight L/R motor mismatch make the square curve and drift just like a physical robot!

#### Trial B — Autonomous Black Line Follower (~2 min)
1. Select **`2. Black Line Follower (Arena)`** — the Arena automatically switches to **`Curved Line-Following Track`** with a 22 mm matte-black oval tape loop.
2. Click **`Run`** (try **`2×`** speed too!) and watch the two sensor spots (`P13`/`P14`) on the robot's nose sample the real black pixels below them, automatically steering left/right around every curve with `Hits: 0`.

#### Trial C — Ultrasonic Obstacle Avoidance & Live Mode Toggle (~2 min)
1. Select **`3. Ultrasonic Obstacle Avoidance (Arena)`** — the Arena switches to **`Obstacle Avoidance Course`** showing `Block A`, `Pillar 1`, `Pillar 2`, and `Wall B` with a live translucent `±15°` sound cone.
2. Click **`Run`** — watch the robot detect `Block A` at `< 24 cm`, beep its buzzer, flash red RGB LEDs, reverse, and steer cleanly around obstacles with `Hits: 0`.
3. While it is still driving, click **`Realistic`** ↔ **`Ideal`** — the amber badge and physics profile switch live mid-run! Click **`Stop`**.

#### Trial D — Raw I2C Script (`Left=50, Right=20`) in Ideal vs. Realistic (~2 min)
1. Select **`5. Raw I2C Motors (No maqueen.py)`** and click **`Run`** in **`Ideal`** mode — both motors spin (`50` & `20`), driving a gentle right-hand curve.
2. Switch to **`Realistic`** mode and click **`Run`** again — because `PWM 20` is below the real N20 breakaway threshold (`32`), the right wheel stalls while the left wheel turns, pivoting tightly around the right tire!

---

### Phase 2 Bench Electronics Trials (~8 Minutes)

*(Note: For manual bench sensor trials like Trial 1 below, click **`Manual Bench`** in the Arena toolbar or right panel to use the manual line toggles and ultrasonic slider.)*

#### Trial 1 — Full Hardware Showcase & Live Sensors (~2 min)
1. Select **`4. Maqueen Full Hardware Showcase`** from **`Examples…`**, switch to **`Manual Bench`**, and click **`Run`**.
2. Watch the Maqueen Dashboard: red headlights (`P8`/`P12`) glow, 4 RGB underglow LEDs (`0–3`) light up in 4 colors, the `P0` buzzer beeps twice, **Servo S1** sweeps `30° → 150° → 90°`, and motors drive forward then spin in place.
3. Click **`Left (P13)`** (`1` → `0`) or drag the **HC-SR04 Ultrasonic** slider (or **`No Echo`**) — watch Console and the Left Headlight respond live! Click **`Stop`**.

#### Trial 2 — Live Virtual NEC IR Remote Driving (`P16`) (~2 min)
1. Select **`7. NEC IR Remote Control (P16)`** and click **`Run`**.
2. Switch the right panel to **`IR & Config`** and click **`▲`** (Up), **`|<`** (Left), **`>|`** (Right), and **`>||`** (Stop) — drive the robot around the 2D Arena live using real decoded 32-bit NEC IR pulses! Click **`Stop`**.

#### Trial 3 — Physical `P0` Buzzer Slide Switch & Pin Conflicts (~2 min)
1. Select **`6. Headlights, 4× RGB & Buzzer`**, toggle **`Buzzer P0: OFF`**, and click **`Run`** — `maqueen.play_buzzer()` stays silent while `music.play()` still plays on the micro:bit V2 rear speaker. Re-enable **`Buzzer P0: ON`**.
2. In **`IR & Config`**, keep **`Buzzer Switch (P0)`** checked and set **Gravity `P0`** to **`Analog Input`** to see the live amber **`Pin P0 conflict`** warning banner. Restore Gravity `P0` to `None`.

#### Trial 4 — Live Mid-Run Hardware Unplug & Custom Modules (~2 min)
1. Run **`4. Maqueen Full Hardware Showcase`** until Console prints `Ultrasonic=... cm`.
2. **Without stopping**, open **`IR & Config`** and uncheck **`HC-SR04 (P1/P2)`** — the ultrasonic cone disappears in the Arena, Console flips live to `Ultrasonic=-1 cm`, and the Hardware card shows `Detached`. Re-check it and click **`Stop`**.
3. Click **`+ New Module`** to create a custom Python file (or try `maqueen.py` to see the amber **`custom`** override badge), then delete the test tab with its trash icon.

---

## 4. Two Ways to Program Your Maqueen Lite

Both approaches control the **exact same virtual hardware** and transfer cleanly to a physical BBC micro:bit V2 + Maqueen Lite 4.2:

1. **Using the built-in `maqueen.py` helper library:**
   ```python
   from microbit import *
   import maqueen

   maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 180)
   sleep(500)
   maqueen.motor_stop()
   ```
2. **Using raw `microbit` APIs directly (no `maqueen.py` needed):**
   ```python
   from microbit import *

   i2c.init()
   i2c.write(0x10, bytearray([0, 0, 180]))  # Left motor forward, speed 180
   i2c.write(0x10, bytearray([2, 0, 180]))  # Right motor forward, speed 180
   sleep(500)
   i2c.write(0x10, bytearray([0, 0, 0]))
   i2c.write(0x10, bytearray([2, 0, 0]))
   ```

---

## 5. Transferring Programs to Physical Hardware (Flashing `.hex`)

1. Test and debug your program in the simulator (try **Realistic** mode to check for motor deadzone and drift!).
2. Click **`.hex`** in the top control bar.
   - If your code imports `maqueen`, our pure-MicroPython `maqueen.py` is bundled automatically.
   - If you wrote raw `microbit`-only code (`i2c.write(0x10, ...)`), only your project files are bundled.
   - If you created your own custom `maqueen.py` or helper modules (e.g., `my_effects.py`), all of them are packed cleanly into the micro:bit flash filesystem.
3. Connect your BBC micro:bit V2 via USB so it appears as the **`MICROBIT`** drive, and drag-and-drop the downloaded `.hex` file onto it. Once the yellow LED stops blinking, plug the micro:bit V2 into your DFRobot Maqueen Lite 4.2 and switch power ON!

---

## 6. Shareable & Book QR-Code Deep-Link URLs *(v1.1)*

You can link directly to any mission, arena, physics mode, Hardware 101 section, or the Interactive Tour using permanent query parameters — ideal for classroom handouts and printed book QR codes:

| Parameter | Examples | What It Does |
|---|---|---|
| `?m=<number>` or `?mission=<slug>` | `?m=9` or `?mission=black-line-follower` | Loads that mission and its recommended arena (compact `?m=9` produces clean, low-density QR codes!). |
| `&a=<id>` or `&arena=<id>` | `&a=curved-line-track`, `&arena=maze` | Overrides the active arena preset (`open-practice`, `straight-line-track`, `curved-line-track`, `obstacle-course`, `maze`, `multi-object-nav`). |
| `&physics=ideal\|realistic` | `?m=7&physics=realistic` | Opens the simulator in **Ideal** or **Realistic Maqueen** physics mode. |
| `&learn=microbit\|maqueen\|python` | `?learn=maqueen` | Opens the **Hardware & MicroPython 101 Explorer** straight to that tab. |
| `?tour=1` | `?tour=1` | Launches the **6-Step Interactive Spotlight Tour** immediately. |
| `&autorun=1` | `?m=5&autorun=1` | Automatically starts running the mission as soon as MicroPython WASM boots. |
| `&mode=challenge\|solution` | `?m=9` (default Challenge) or `?m=9&mode=solution` | Selects **Challenge Mode** (`# TODO:` starter + hints, default for `?m=…`) or **Full Solution Mode** (`&mode=solution`). |

> **Draft Safety Guarantee:** If you open a `?m=...` link (or click **"Try in Simulator"** in Hardware 101) while you have unsaved custom code in the editor, the simulator automatically preserves your previous code under **`Saved → Auto-Backup: Previous Draft`** so your work is never lost!
