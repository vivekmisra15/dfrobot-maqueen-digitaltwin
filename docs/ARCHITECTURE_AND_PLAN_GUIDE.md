# Simplified Architecture & Build Guide (Non-Technical Go-To Read)

> **Who this guide is for:** Anyone who wants a clear, plain-English overview of **how our Maqueen Lite robot simulator works**, **what we have built so far**, and **what comes next** — without needing a software engineering background.
>
> **Companion docs:**
> - Hands-on screen tour & quick-start trials: [USER_GUIDE.md](./USER_GUIDE.md)
> - Our rules of the road: [DESIGN_PRINCIPLES.md](./DESIGN_PRINCIPLES.md)
> - Why we made each big choice: [DECISION_LOG.md](./DECISION_LOG.md)
> - Detailed technical progress & bug-fix journal: [BUILD_PROGRESS_AND_LEARNING_LOG.md](./BUILD_PROGRESS_AND_LEARNING_LOG.md)
>
> **Last updated:** 2027-01-01 (v1.3 Release — Local-First Gamification, 3-Star Mastery & Kind Streaks!)

---

## 1. The Big Picture: Two Rooms Working Together

Think of our browser app like a **theatre with two separate rooms**:

1. **The Front Stage (What You See & Click):** The Python code editor, the live **2D Driving Arena** where the robot drives around tracks and obstacles, the independent hardware dashboards (micro:bit screen + Maqueen lights, motors, and sensors), the virtual IR remote, the console, and the sound speakers.
2. **The Backstage Workshop (The Invisible Engine):** Runs in the background inside your browser. It holds the real MicroPython brain, all the virtual wires and chips of the micro:bit and Maqueen, and the physics world that moves the robot.

Why separate them? Because if a student accidentally writes a loop that never ends (`while True: pass`), only the Backstage Workshop stays busy — **the Front Stage never freezes**, and you can click **Pause** or **Stop** at any moment!

```mermaid
flowchart LR
    subgraph Stage["Front Stage (Browser UI)"]
        Ed["Python Code Editor\n(Multi-File Tabs)"]
        Arena["2D Robot Arena\n(Live Canvas + Trail + Cone)"]
        Dash["Hardware Dashboards\n(Maqueen 4.2 + micro:bit V2)"]
        Debug["Console, Monitors & Sound"]
    end

    subgraph Bridge["Instant Pass-Through Window"]
        Ctrl["Live Controls\n(Pause, Stop, Speed, Ideal/Realistic, Buttons, IR)"]
        Snap["Live 60 FPS Updates\n(Robot Pose, LEDs, Motors, Sensors, Logs)"]
    end

    subgraph Backstage["Backstage Workshop (Background Engine)"]
        MP["Real MicroPython Brain"]
        HAL["Virtual Wires & Chips\n(Pins, I2C Motor Chip, Sensors)"]
        Phys["2D Physics, Collisions & Arena\n(Differential Drive + Line/SR04)"]
        MP <--> HAL
        HAL <--> Phys
    end

    Ed -->|"Send Python files"| MP
    Dash --> Ctrl
    Ctrl --> Backstage
    Backstage --> Snap
    Snap --> Arena
    Snap --> Dash
    Snap --> Debug
```

---

## 2. How Student Code Controls the Virtual Robot

Whether you use our friendly helper library (`import maqueen`) **or** write raw micro:bit commands directly (`i2c.write(0x10, ...)` without `maqueen` at all), your code flows through the exact same virtual hardware:

```python
maqueen.motor_run(maqueen.LEFT, maqueen.FORWARD, 180)
sleep(500)
```

1. **Helper Library (`maqueen.py`) — 100% Optional & Real:** Our built-in `maqueen.py` uses zero simulator tricks. It simply sends the exact same signals a real micro:bit sends over the wires (`i2c.write(0x10, ...)`). Students can skip `maqueen.py` completely, or even write their own custom helper modules (like `my_drive.py`) and import them!
2. **Virtual Wires & Chips:** Our virtual Maqueen motor chip receives the message, updates the Left Motor to **Forward, Speed 180/255**, and logs the message so students can inspect it in the **I2C Bus** monitor.
3. **Controlled Virtual Clock:** During `sleep(500)`, time advances in tiny identical steps (`2 milliseconds` each). That means the simulation stays completely repeatable — and works smoothly in Slow Motion (`0.25×`), Fast Forward (`4×`), or when Paused!
4. **Live Visuals & Sound:** Up to 60 times a second, the Backstage Workshop sends the latest state to the Front Stage, lighting up the exact LEDs, spinning the motor gauges, and playing real audio tones!

---

## 3. Plain-English Glossary

| Term | Plain-English Meaning | Why It Matters Here |
|---|---|---|
| **WebAssembly (WASM)** | Runs the real MicroPython engine directly inside your browser with no internet server required. | Students write genuine MicroPython — not a fake look-alike. |
| **Web Worker** | A background lane in your browser so heavy work never freezes clicks or typing. | Keeps the **Pause** and **Stop** buttons instant even on infinite loops. |
| **SharedArrayBuffer (SAB)** | A tiny shared notepad both rooms can read instantly without waiting in line. | Lets button presses, sensor sliders, hardware switches, and Stop work live in milliseconds. |
| **I2C Bus (`0x10`)** | A 2-wire messaging line (`P19` & `P20`) connecting the micro:bit to the Maqueen's motor/servo chip. | How Python controls motor direction, motor speed, and servos `S1`/`S2`. |
| **PWM (0–255)** | Rapid power pulsing used to control motor speed, LED brightness, or buzzer pitch. | `0` = stopped, `255` = full speed. |
| **Pin-Sharing Conflict** | When two physical parts on the real circuit board share the same wire (like `P0` Buzzer vs. Gravity Port `P0`). | Our simulator models real Maqueen board rules and warns clearly when parts conflict! |
| **NEC IR Protocol** | The blinking infrared light pattern used by the DFRobot remote control on pin `P16`. | Pressing a virtual remote key sends the real pulse pattern that Python decodes. |
| **Virtual Filesystem** | A mini in-memory folder holding `main.py`, `maqueen.py`, and any custom `.py` files you create. | Lets students split their code into multiple `.py` files and `import` their own libraries. |

---

## 4. Maqueen Lite 4.2 Hardware Cheat Sheet

| Robot Part | Wire / Address | What It Does | Real-World Rules Modeled |
|---|---|---|---|
| **Left & Right Motors** | I2C `0x10` (`0x00` L, `0x02` R) | Forward / Reverse, Speed `0–255` | Controlled identically by `maqueen.py` or raw `i2c.write()`. |
| **Servos S1 & S2** | I2C `0x10` (`0x14` S1, `0x15` S2) | Angle `0°–180°` (arms/grippers) | Optional plug-in attachments (toggle ON/OFF). |
| **Front Headlights** | `P8` (Left), `P12` (Right) | Red LEDs (`1` = ON, `0` = OFF) | Independent control; supports brightness dimming too. |
| **4× RGB Underglow** | `P15` (`neopixel`) | 4 full-color lights (`0, 1, 2, 3`) | Uses standard `neopixel.NeoPixel(pin15, 4)`. |
| **2× Line Sensors** | `P13` (Left), `P14` (Right) | `0` = Black line, `1` = White floor | Automatically reads the real black floor tape under the robot's nose in `Live Arena` (or manual toggles in `Manual Bench`). |
| **Onboard Buzzer** | `P0` (behind physical switch) | Plays tones / beeps | **Shared Pin #1:** Shares `P0` with Gravity Port `P0` (flip switch OFF to use Gravity `P0`). Also, micro:bit V2 `music` plays on *both* the micro:bit speaker and `P0` unless `speaker.off()` is called! |
| **Ultrasonic Sensor** | `P1` (TRIG), `P2` (ECHO) | Measures distance (`2–400 cm`) | **Shared Pin #2:** Optional plug-in module that shares `P1`/`P2` with Gravity Ports `P1`/`P2`. |
| **IR Remote Receiver** | `P16` | Receives DFRobot remote presses | Sends genuine NEC timing pulses decoded by standard MicroPython. |
| **micro:bit 5×5 Screen** | `P3, P4, P6, P7, P9, P10` | Displays icons, text & light level | Warns if code tries to use these pins while the screen is ON. |

---

## 5. What We've Built So Far & What Comes Next

We build in clear, usable milestones — at the end of every phase, you get a real working upgrade you can try out right away.

### [x] Phase 1 — BBC micro:bit V2 Coding Workbench *(Complete)*
**What it gives you:** A complete, local-first Python lab for the BBC micro:bit V2 right in your browser.
- **Multi-File Python Editor:** Write `main.py`, click **`+ New Module`** to create your own reusable `.py` helper libraries (and `import` them!), import/export `.py` files, and save projects locally in your browser.
- **Safe Playback Controls:** **Run**, **Pause**, **Resume**, **Stop**, **Reset**, and **Speed Control (`0.25×` to `4×`)** — even an accidental infinite loop stops instantly without freezing the browser.
- **Interactive BBC micro:bit V2 Board:** Working 5×5 red LED screen (icons, scrolling text, pixels), clickable Buttons A & B, gold Touch Logo, audible V2 Speaker (`music` melodies & tones), plus live sliders for Accelerometer (+ Shake button), Compass, Temperature, Light, Sound, and virtual Radio.
- **Live Inspector Drawer:** Switch between **Console** (with unread badges & instant error focus), **Pins (`P0–P20`)**, **I2C Bus**, and **Events**.

---

### [x] Phase 2 — DFRobot Maqueen Lite 4.2 Virtual Electronics *(Complete)*
**What it gives you:** Every single light, motor, buzzer, servo, sensor, remote receiver, and expansion port on the real Maqueen Lite 4.2 — wired up accurately and ready to program!
- **Dedicated Maqueen Lite 4.2 Hardware Dashboard:** Independently displays Left & Right front red headlights, all 4 full-color RGB underglow LEDs, Left & Right motor direction & speed bars (`0–255`), Servos `S1` & `S2` angle dials, and the onboard `P0` passive buzzer (with its own distinct buzzer sound!).
- **Works Two Ways (Your Choice):** Use our built-in, hardware-portable **`import maqueen`** helper library **OR** write raw **`from microbit import *`** code (`i2c.write(0x10, ...)`, `pin8.write_digital(1)`) — both drive the exact same virtual hardware! And if a student creates a custom `maqueen.py` tab, it cleanly overrides the built-in one.
- **Interactive Bench Sensors & Virtual 21-Key IR Remote:** Flip the Left/Right line sensors between Black (`0`) and White (`1`), slide the Ultrasonic obstacle distance (`2–400 cm` or `No Echo`), and click buttons on the Virtual DFRobot Remote to steer the robot live!
- **Real Hardware Rules & Live Configurator:** Plug/unplug the Ultrasonic sensor, Servos `S1`/`S2`, Gravity expansion modules (`P0`–`P2`), External I2C sensor (`0x48`), or flip the physical **`P0` Buzzer Slide Switch** — even *while a program is running* — with clear amber warnings whenever real hardware pins conflict.
- **8 Ready-to-Run Examples:** Showcase, Raw I2C Motors (no `maqueen.py` needed!), Headlights/RGB/Buzzer, NEC IR Remote Control, Servo Sweep, micro:bit Buttons/Speaker, Multi-File Custom Library, and Infinite Loop Stop Test.

---

### [x] Phase 3 — Robot Physics & Live 2D Driving Arena *(Complete — MVP Milestone!)*
**What it gives you:** The full **3-pane robotics simulator** where MicroPython code drives a real virtual Maqueen Lite around tracks and obstacles!
- **Top-Down 2D Driving Arena (Center Pane):** True-scale `120 × 80 cm` tabletop with a `10 cm` reference grid, live trajectory trail, animated wheel treads, glowing red front headlight cones, 4 RGB underglow halos, Servo `S1` arm, collision flash, and live telemetry (`Position`, `Compass Heading`, `Speed`, `Distance`, `Line Sensors`, `Ultrasonic`, `Hits`).
- **Ideal Mode (Default) + 1-Click Realistic Maqueen Mode:** Start with clean, repeatable driving (`Ideal`), then flip a single toggle (even mid-run!) to experience real N20 gear-motor breakaway deadzone (`PWM < 32` stalls!), `65 ms` motor inertia lag, `4.2 V` battery scaling, slight L/R wheel drift, and ultrasonic jitter!
- **Real Environment Sensors & IMU Coupling:**
  - **Line Sensors (`P13`/`P14`):** Sample the exact matte-black tape pixels directly underneath the robot's front sensors for genuine closed-loop line following.
  - **Ultrasonic Sensor (`P1`/`P2`):** Casts a live 9-ray `±15°` sound cone against walls, blocks, and circular pillars, displaying the real-time beam and hit distance (`cm`).
  - **micro:bit V2 Compass & Accelerometer:** Automatically read the robot's real heading as it turns (`compass.heading()`) and feel physical bumper impacts (`accelerometer` shock + `'shake'` gesture).
  - **Live Arena ↔ Manual Bench Toggle:** Switch anytime between real arena sensors and manual right-panel bench overrides.
- **3 Starter Arenas & 3 New Driving Missions (11 Examples Total):** `Square Drive Pattern` (`Open Practice Area`), `Black Line Follower` (`Curved Line-Following Track`), and `Ultrasonic Obstacle Avoidance` (`Obstacle Avoidance Course`), plus the Raw I2C and IR Remote programs now drive the robot live across the Arena!

---

### [x] Phase 4 — Interactive Track Builder & 6 Ready-Made Courses *(Complete)*
**What it gives you:** A full creative robotics playground where students can build, test, and save their own custom tracks and obstacle courses — even **while a program is running**!
- **6 Ready-Made Courses:** `Open Practice Area`, `Straight Line-Following Track`, `Curved Line-Following Track`, `Obstacle Avoidance Course`, `Corridor Maze` (with a black finish ring!), and `Multi-Object Navigation Course`.
- **Live Interactive Environment Builder:** Paint matte-black electrical tape (`16–48 mm` widths), erase back to white, drop rectangular blocks or circular pillars, drag and resize obstacles with live handles, reposition/aim the robot's Start Pose, Undo edits, or clear/reset the course — and every edit feeds into the robot's sensors in **under 2 milliseconds even while code is actively driving**!
- **Save, Reopen & Share Custom Courses:** Save custom arenas locally in the browser (`★ Saved Custom Courses`) or Export/Import `.arena.json` files.
- **Corridor Maze Navigator Example (`12` Examples Total):** Drives all 4 corners of the S-shaped Corridor Maze with `0` wall collisions and celebrates when its line sensors detect the goal ring.

---

### [x] Phase 5 — Full Debugging Lab, 17 Guided Missions & `.hex` Robot Export *(Complete — v1.0 Release!)*
**What it gives you:** Complete step-by-step debugging, live motor/sensor charts, a structured mission curriculum, full hardware transparency, and 1-click transfer to a real physical Maqueen Lite!
- **Single-Step Debugger (`Step`) & Live Line Highlighting:** Walk through any Python program one line at a time (starting from line 1 or from a Pause) with amber active-line highlighting in the editor, and click any `file:line` badge in the **I2C** or **Events** tabs to jump straight to the exact line of Python that triggered a hardware action!
- **Live Telemetry Strip Charts (`Charts` Tab):** Real-time graphs comparing **Left & Right Commanded Motor PWM vs. Actual Wheel Speed** (making Realistic Mode's `65 ms` motor inertia lag and PWM deadzone immediately visible!) alongside live **HC-SR04 Ultrasonic Distance** and **`P13`/`P14` Line Sensor** traces.
- **17 Guided MicroPython Missions (`Missions` Modal):** Every core experiment — from micro:bit buttons, headlights, 4× RGB, buzzer, motors, raw I2C, square drive, line sensing, autonomous line following, ultrasonic braking, obstacle avoidance, NEC IR remote, servo sweep, corridor maze, and multi-file custom libraries — complete with Goal, Hardware Used, Expected Behavior, and What to Observe cards.
- **In-App Compatibility Matrix (`Compat` Modal):** Transparent breakdown of what is Fully Supported, Supported with Approximations, or Not Yet Supported, plus clearly documented physical simulation limits.
- **1-Click `.hex` Export for Physical BBC micro:bit V2:** Packs `main.py`, any custom `.py` helper modules, and pure-MicroPython `maqueen.py` directly into official MIT-licensed BBC micro:bit V2 MicroPython firmware right inside your browser (100% offline!) — ready to drag and drop onto a physical micro:bit V2!

---

### [x] v1.1 — Calm Studio UI, Light/Dark Themes, Interactive 101 & Book QR Deep-Links *(Complete)*
**What it gives you:** A calm, unhurried studio look with Light & Dark themes, a decluttered workspace, interactive clickable hardware guides, beginner + power-user tours, and permanent book QR links!
- **`Paper Lab` (Light, Default) & `Night Lab` (Dark) Themes:** Opens in a warm architectural linen-and-porcelain light theme with matching light Python syntax highlighting and crisp physical PCB cards, plus a 1-click **Moon/Sun** toggle to switch to Dark `Night Lab` anytime.
- **Calm 2-Pane Default + Smart Dynamic-Resize Hardware Drawer:** Opens in a spacious 2-pane view (Code + Arena) with Arena Builder tucked neatly behind **`Edit Arena`** and instant hover tooltips on every button. On first visit, the right-hand Hardware Dashboard gently peeks out side-by-side for ~2.6 seconds (hover to keep open!) before tucking into a slim right-edge **`◀ Hardware`** tab with live LED/motor/audio dots — opening it smoothly resizes Code & Arena so nothing is ever covered, and micro:bit/IR/buzzer missions auto-open it automatically!
- **Minimal 2-Choice Welcome Splash + Always-Accessible `Learn ▾` Menu:** First-time visitors choose directly between **Hardware & MicroPython 101 Explorer** or **Skip 101 → 6-Step Guided Tour** (or jump straight to coding). Returning users can open **`Learn ▾`** anytime to re-launch **101 Explorer**, **Tour 101**, the user-triggered **Workbench 102: Power Tools Tour**, **5-Second Live Preview**, or the **Welcome Splash**.
- **Interactive Hardware & MicroPython 101 Explorer:** Clickable diagrams of **BBC micro:bit V2 ("The Brain")** and **DFRobot Maqueen Lite 4.2 ("The Body")** plus a **MicroPython Quick Reference** cheat sheet — click any part for a plain-English explanation, analogy, and 1-click **"Try in Simulator"** live demo!
- **Permanent Book/QR Deep-Links & Non-Destructive Draft Backup:** Direct links like `?m=9`, `?m=11&physics=realistic`, or `?learn=maqueen` jump straight to any mission, arena, or 101 tab (plus a **Copy QR Link** button inside `Missions`), automatically backing up any unsaved custom code under **`Project → Saved → Auto-Backup: Previous Draft`**.

---

### [x] v1.2 — Active Learning Engine: Challenge Mode (Default), 3-Tier Hints & Live Goal Checks *(Complete)*
**What it gives you:** Turns all 17 missions into an interactive, self-checking robotics course where students actively write and test their own Python instead of just clicking Run on pre-finished code!
- **Challenge Mode by Default (All 17 Missions):** Selecting any mission (or scanning a book QR link like `?m=9`) loads clean `# TODO:` starter code instead of spoiling the answer up front. (Initial landing still opens a ready-to-run starter so pressing **Run** works immediately on visit #1!)
- **Progressive 3-Tier Hints (`Hints 0/3`):** Stuck learners unlock one nudge at a time (*Concept → Exact MicroPython API → Code Structure*) inside a scrollable inline drawer right above the editor.
- **Safe `Challenge` ↔ `Solution` Toggle:** Anyone can peek at the full working reference solution anytime (with a gentle 1-click confirmation), while their own typed Challenge code stays safely saved per mission in the browser so switching back restores every line untouched.
- **Live Automated Goal Verification (`Goals 0/3` → `3/3 ✓`):** Real-time checkmarks verify actual simulated hardware and 2D Arena outcomes (headlights, RGB LEDs, buzzer, servo sweep, raw I2C packets, line tracking, ultrasonic braking, obstacle avoidance, and corridor maze navigation) — rewarding *any* valid MicroPython approach! Completed missions earn green **`✓`** badges in `Missions` and a 1-click **`Next Mission →`** banner.

---

### [x] v1.3 — Local-First Gamification: 5 Skill Tracks, 3-Star Mastery, Kind Streaks & 10 Badges *(Complete)*
**What it gives you:** Gentle, encouraging momentum for students building skills over weeks — with **zero accounts, zero servers, and zero punitive streak anxiety**!
- **5 Progressive Skill Tracks & 3-Star Mastery (`51 ★` Max):** Organizes all 17 missions into 5 clear robotics milestones (*Foundations → Lights, Sound & Servos → Motors & Kinematics → Smart Sensors & IR → Autonomous Robotics*). Earn **1 Star** in Solution Mode, **2 Stars** in Challenge Mode with hints, **3 Stars** for solving a Challenge solo with 0 hints, plus a **`Real`** shield badge for passing driving missions in Realistic Physics Mode.
- **Kind Daily Streak + Weekly Builder Streak + 12-Week Heatmap:** Running any MicroPython program counts as an active coding day. Includes **2 automatic rest days per week (Mon–Sun)** built in so school exams and weekends never punish a learner, plus a **Weekly Builder Streak** for robotics-club schedules and a visual 12-week coding activity grid.
- **10 Milestone Badges, Builder Rank & Portable `.json` Backup:** Unlock 10 engineering badges (with live unlock toasts and Console logs), grow from *Apprentice* to *Robotics Architect*, and export/merge your progress via a tiny `.json` file whenever switching between a school laptop and a home computer.

---

## 6. How We Keep Quality High

Every time we finish a phase (and before starting the next), we verify our simulator three ways:
1. **Automated Hardware, Mission, Progression & `.hex` Checks (`79` passing tests today):** Fast tests that run real MicroPython code automatically in ~1.9 seconds to verify motors, lights, sensors, IR decoding, pin conflicts, physics kinematics, all 17 Full Solutions (100% goals passing) + all 17 Challenge Scaffolds (zero errors, zero false passes), 3-star mastery & 2-rest-day kind streak math + JSON merge backup, all 15 Learn 101 & Live Preview snippets, deep-link parsing & draft protection, live mid-run arena editing, multi-file source-line attribution, telemetry recording, real `.hex` filesystem round-tripping, and exact repeatability.
2. **Live Browser Walkthroughs:** We run the real app in a browser after every milestone to confirm buttons, visual indicators, audio, and error handling work smoothly with zero browser errors.
3. **Technical Progress Journal:** Every engineering lesson and bug we catch along the way is recorded in [BUILD_PROGRESS_AND_LEARNING_LOG.md](./BUILD_PROGRESS_AND_LEARNING_LOG.md).
