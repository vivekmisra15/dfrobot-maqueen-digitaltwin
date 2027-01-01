# DFRobot Maqueen Lite Digital Twin

[![Live Demo](https://img.shields.io/badge/Live%20Simulator-v1.3%20on%20GitHub%20Pages-10b981.svg)](https://vivekmisra15.github.io/dfrobot-maqueen-digitaltwin/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Tests](https://img.shields.io/badge/Vitest-79%20passing-brightgreen.svg)](#development--testing)
[![Runtime](https://img.shields.io/badge/Runtime-MicroPython%20WASM-0ea5e9.svg)](#architecture)
[![Hardware](https://img.shields.io/badge/Target-micro%3Abit%20V2%20%2B%20Maqueen%20Lite%204.2-e11d48.svg)](#hardware-modeled)

> **Try it right in your browser (no install or sign-in):** **[Launch Maqueen Lite Digital Twin →](https://vivekmisra15.github.io/dfrobot-maqueen-digitaltwin/)**

A **local-first, browser-based MicroPython robotics simulator and digital twin** for the **DFRobot Maqueen Lite (V4.2 / ROB0148)** controlled by a **BBC micro:bit V2**.

Write genuine MicroPython in the browser, watch every onboard LED, motor, servo, buzzer, and sensor respond in real time, drive across interactive 2D tracks and obstacle courses, debug line-by-line with live telemetry charts, and export a ready-to-flash **`.hex`** file straight to physical hardware — with **zero cloud accounts or backend servers**.

---

## Why This Simulator?

- **Real MicroPython (Not a Mock Dialect):** Executes upstream **MicroPython WebAssembly** inside a dedicated Web Worker with a deterministic `2 ms` Virtual Clock — infinite `while True:` loops never freeze the browser and stop cleanly through `finally:` blocks.
- **One Hardware Truth:** Works identically whether you use our pure-MicroPython `maqueen.py` helper library, write **raw `microbit` I2C/GPIO commands** (`i2c.write(0x10, ...)` without `maqueen.py`), or author and `import` your own multi-file `.py` libraries.
- **Strict Physical Fidelity:** Models real Maqueen Lite 4.2 pin-sharing rules (`P0` Buzzer slide switch vs. Gravity `P0`, HC-SR04 `P1`/`P2` vs. Gravity `P1`/`P2`, micro:bit V2 dual-output audio, raw active-low 32-bit NEC IR pulse trains on `P16`).
- **Offline `.hex` Export to Real Hardware:** Bundles `main.py`, custom student `.py` modules, and `maqueen.py` into official MIT-licensed BBC micro:bit V2 MicroPython firmware directly in the browser.

---

## Key Features

### Hardware Modeled
| Subsystem | Virtual Hardware & Interfaces |
|---|---|
| **BBC micro:bit V2** | 5×5 LED matrix (`display`, `Image`), Buttons A & B, Gold Touch Logo, V2 Speaker (`music`), Accelerometer + Compass (coupled to 2D Arena), Temperature, Light, Microphone, Virtual Radio, GPIO (`P0`–`P20`), I2C, SPI & UART |
| **Maqueen Lite 4.2 (`ROB0148`)** | I2C `0x10` coprocessor (Left `0x00` & Right `0x02` N20 motors, Servos `S1` `0x14` & `S2` `0x15`, firmware `"V4.2"`), Front Red Headlights (`P8`/`P12`), 4× WS2812B RGB Underglow (`P15`), Passive Buzzer + Physical Slide Switch (`P0`), Dual IR Line Sensors (`P13`/`P14`), Optional HC-SR04 Ultrasonic (`P1`/`P2`), 38 kHz NEC IR Receiver (`P16`) + 21-Key Virtual Remote, Gravity `P0`–`P2` & External I2C `0x48` |

### 2D Physics & Interactive Environment Builder
- **Ideal Mode (Default) + 1-Click Realistic Maqueen Mode:** Switch live mid-run between zero-drift Ideal kinematics and Realistic N20 physics (PWM 32 breakaway deadzone, `65 ms` motor inertia lag, `4.2 V` battery scaling, slight L/R wheel drift, deterministic ultrasonic noise).
- **6 Built-In Courses:** Open Practice Area, Straight Line-Following Track, Curved Line-Following Track, Obstacle Avoidance Course, Corridor Maze (with goal ring), and Multi-Object Navigation Course.
- **Live Mid-Run Arena Builder:** Paint matte-black floor tape (`16–48 mm`), erase to white, drop/drag/resize blocks and circular pillars, aim Start Pose, Undo, save custom courses locally in IndexedDB, and Import/Export `.arena.json` — all reacting in `≤ 2 ms` even while code is actively running.

### Calm Studio UI, Themes, Onboarding & Hardware 101
- **`Paper Lab` (Light Default) & `Night Lab` (Dark) Themes:** Warm architectural linen-and-porcelain light workspace with matching light CodeMirror syntax highlighting and a 1-click theme switcher.
- **Spacious 2-Pane Default + Dynamic-Resize Hardware Push-Drawer:** Opens with generous Code + Arena room while the right-hand Hardware Dashboard gently peeks once on first visit before tucking into a slim **`◀ Hardware`** edge tab (with live LED/motor/audio dots); opening it dynamically resizes Code & Arena side-by-side so nothing is ever covered, and micro:bit/IR/buzzer missions auto-open it automatically.
- **Decluttered Controls & Hover Tooltips:** Consolidated **`Missions`**, **`Learn ▾`**, and **`Project ▾`** controls, on-demand **`Edit Arena`** builder toggle, collapsible Console drawer, and plain-English hover tooltips on every button.
- **Minimal Welcome Splash + Tour 101 & Workbench 102:** Clean 2-choice startup screen plus beginner (**Tour 101**) and optional power-user (**Workbench 102**) guided tours — all reopenable anytime from **`Learn ▾`**.
- **Interactive Hardware & MicroPython 101 Explorer:** Clickable diagrams of **BBC micro:bit V2** and **DFRobot Maqueen Lite 4.2** with plain-English explanations, 1-click **"Try in Simulator"** snippets, and a MicroPython Quick Reference cheat sheet.
- **Shareable & Book QR Deep-Links:** Link directly to any mission (`?m=9`), arena (`&a=curved-line-track`), physics preset (`&physics=realistic`), or 101 guide (`?learn=maqueen`) with automatic non-destructive backup of any unsaved student draft.
- **Single-Step Debugger (`Step`):** Line-by-line execution with amber active-line highlighting, automatic tab-following across multi-file imports, and clickable `file:line` jump links in the **I2C** and **Events** monitors.
- **Live Telemetry Strip Charts (`Charts` Tab):** Real-time SVG graphs comparing Left/Right Motor Commanded PWM vs. Actual Wheel Speed alongside HC-SR04 distance and `P13`/`P14` line triggers.
- **Challenge Mode (Default) + 3-Tier Hints & Live Goal Verification:** Every one of the **17 Guided Missions** opens in **Challenge Mode** with `# TODO:` starter code, progressive 3-tier hints (*Concept → MicroPython API → Structure*), safe **`Challenge` ↔ `Solution`** switching (preserving student drafts per mission!), and live real-time hardware/physics goal checkmarks.
- **17 Guided MicroPython Missions (`Missions`):** Structured learning briefings with 3-star mastery ratings (`★☆☆`–`★★★`), **QR Link (`?m=…`)** and **Solution Link (`?m=…&mode=solution`)** buttons — all verified by automated 17×2 tests.
- **Local-First Gamification, Kind Streaks & Portable Backup (`Progress`):** 5 Skill Tracks covering all 17 missions (`51 ★` max + Realistic Physics Shield), a **Kind Daily Streak** with **2 automatic rest days/week (Mon–Sun)** + **Weekly Builder Streak**, a 12-week coding activity heatmap, 10 Milestone Badges with live unlock toasts, Builder Rank XP, and non-destructive `.json` Export/Merge Import — zero accounts or servers required.
- **In-App Compatibility Matrix (`Compat`):** Transparent breakdown of full support, physical approximations, and documented simulation limits.

---

## Quick Start (Run Locally)

**Prerequisites:** Node.js `>= 20` and `npm`.

```bash
git clone https://github.com/vivekmisra15/dfrobot-maqueen-digitaltwin.git
cd dfrobot-maqueen-digitaltwin
npm install
npm run dev
```

Open **http://localhost:5173/** in Chrome, Edge, Firefox, or Safari.

---

## Two Ways to Program Your Virtual Maqueen

Both approaches drive the **exact same virtual I2C/GPIO bus** and transfer cleanly to physical hardware:

```python
# Option 1: Built-in pure-MicroPython helper library
from microbit import *
import maqueen

maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 180)
sleep(600)
maqueen.motor_stop()
```

```python
# Option 2: Direct micro:bit I2C commands (no maqueen.py needed)
from microbit import *

i2c.init()
try:
    i2c.write(0x10, bytearray([0, 0, 50]))  # Left motor forward, PWM 50
    i2c.write(0x10, bytearray([2, 0, 20]))  # Right motor forward, PWM 20
    sleep(800)
finally:
    i2c.write(0x10, bytearray([0, 0, 0]))
    i2c.write(0x10, bytearray([2, 0, 0]))
```

---

## Architecture

The simulation core (`src/sim/`) is **100% DOM-free TypeScript**, so the exact same MicroPython WASM runtime, Virtual HAL, and 2D physics engine run both inside the browser's Simulation Web Worker and headlessly in Node.js Vitest tests:

```mermaid
flowchart LR
    subgraph UI["Main Thread (React + CodeMirror 6 + Canvas 2D + SVG)"]
        Ed["Multi-File Editor\n& Single-Step Highlight"]
        Arena["2D Driving Arena\n& Live Builder"]
        Dash["Hardware Dashboards\n(Maqueen 4.2 + V2)"]
        Debug["Console, Charts,\nPins, I2C & Events"]
    end

    subgraph SAB["Zero-Latency SharedArrayBuffer Bridge"]
        Ctrl["Control Slots\n(Pause, Step, Stop, Speed, Modes, Inputs)"]
        Mut["4 KB WorldMutationBus\n(Live Drag & Tape Paint)"]
        Snap["60 Hz Snapshots"]
    end

    subgraph Worker["Simulation Web Worker (DOM-Free src/sim/)"]
        MP["MicroPython WASM\n(v1.27 + VFS)"]
        HAL["Virtual micro:bit V2\n& Maqueen 4.2 HAL"]
        Phys["Fixed-Timestep 2D Physics\n(dt = 2 ms) & Sensors"]
        MP <--> HAL
        HAL <--> Phys
    end

    Ed --> MP
    UI --> Ctrl
    Arena --> Mut
    Ctrl --> Worker
    Mut --> Worker
    Worker --> Snap
    Snap --> UI
```

---

## Development & Testing

```bash
npm run typecheck   # Strict TypeScript check
npm test            # Run all 79 Vitest unit, hardware, physics, mission, progression & .hex tests
npm run build       # Type-check & create static production bundle in dist/
npm run preview     # Preview production build locally
```

> **Static Hosting Note:** Full `Worker + SharedArrayBuffer` features (instant Pause, Single-Step, live mid-run Arena Builder) require Cross-Origin Isolation headers on your static host (`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`).

---

## Documentation

| Guide | Purpose |
|---|---|
| [User Guide](./docs/USER_GUIDE.md) | Screen tour, hands-on quick-start trials, and physical `.hex` flashing instructions |
| [Simplified Architecture & Plan Guide](./docs/ARCHITECTURE_AND_PLAN_GUIDE.md) | Plain-English overview of how the simulator works and what each phase delivers |
| [Design Principles](./docs/DESIGN_PRINCIPLES.md) | The 10 core engineering and educational rules guiding the project |
| [Decision Log (ADRs)](./docs/DECISION_LOG.md) | Chronological record of major architectural & hardware decisions (`ADR-001`–`ADR-023`) |
| [Build Progress & Learning Log](./docs/BUILD_PROGRESS_AND_LEARNING_LOG.md) | Milestone scorecard, test counts, bug audits, and technical lessons learned |
| [Third-Party Notices](./THIRD_PARTY_NOTICES.md) | Open-source licenses and hardware attributions |

---

## License & Disclaimer

Licensed under the [MIT License](./LICENSE).

*Disclaimer: This is an independent open-source educational simulator and is not officially affiliated with, endorsed by, or sponsored by DFRobot or the Micro:bit Educational Foundation. All product names and trademarks belong to their respective owners.*
