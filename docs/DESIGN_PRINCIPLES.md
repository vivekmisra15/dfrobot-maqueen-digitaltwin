# Design Principles — DFRobot Maqueen Lite Digital Twin

> **What this document is:** Our engineering and product "North Star" for building the Maqueen Lite 4.2 + BBC micro:bit V2 MicroPython Simulator. Whenever we face a design trade-off or add a new feature, we check it against these principles.
>
> **Living document:** Updated whenever we refine our approach during the build journey.  
> **Last updated:** 2027-01-01 (v1.3 — Local-First Gamification & Kind Streaks)

---

## 1. Real MicroPython, Not Fake Python
**Rule:** Students must write and run genuine BBC micro:bit V2 MicroPython — never a simplified custom dialect or a desktop Python runtime that hides microcontroller limits.

- **In plain English:** We run the actual MicroPython engine (compiled to WebAssembly) inside the browser. Standard code like `from microbit import *`, `bytearray`, `utime.sleep_ms()`, and `i2c.write()` behaves the way a real micro:bit behaves.
- **What we NEVER do:** Accept CPython-only libraries or invent fake Python syntax that would crash the moment it is copied onto a real micro:bit.
- **How we enforce it:** Every example program runs inside real MicroPython WASM and is verified against the micro:bit V2 API compatibility matrix.

---

## 2. One Hardware Truth (No Visual Shortcuts)
**Rule:** Every visual change on screen must be caused by an actual simulated electrical or protocol signal — never by a shortcut or pre-canned animation.

- **In plain English:** If a student calls `maqueen.set_headlights(maqueen.LEFT, 1)`, our helper writes a digital `1` to virtual pin `P8`, the virtual hardware bus updates `P8`, and the headlight indicator + robot front beam light up *because* `P8` went HIGH. Writing `pin8.write_digital(1)` or `i2c.write(0x10, bytearray([0, 0, 50]))` directly — **without importing `maqueen` at all** — produces the exact same hardware behavior, telemetry, and robot motion.
- **What we NEVER do:** Require `import maqueen` for the robot to work, or let a helper function directly move the robot sprite or toggle a UI light while bypassing the virtual I2C bus or GPIO pins.
- **How we enforce it:** `maqueen.py` is completely optional and pure MicroPython with zero private hooks into the UI or physics engine; both raw `microbit`-only programs and helper-based programs share the exact same Virtual Hardware Bus and are both covered by automated tests.

---

## 3. Honest Physical Fidelity (Including Real Hardware Conflicts)
**Rule:** Model the real Maqueen Lite 4.2 hardware constraints accurately by default, including pin-sharing conflicts and timing realities.

- **In plain English:** On a real Maqueen Lite 4.2, the buzzer shares pin `P0` (behind a physical slide switch), the ultrasonic sensor shares `P1` and `P2` with the Gravity expansion ports, the micro:bit V2 `music` module plays on *both* the V2 speaker and `P0` at the same time, and the IR receiver outputs raw NEC pulse trains on `P16`. Simulating these real rules prevents "worked in the simulator, broke on the real robot" frustration — and teaches real electronics.
- **What we NEVER do:** Pretend conflicting pins are independent, or invent magical interrupt APIs (like an IR callback) that don't exist in real micro:bit V2 MicroPython.
- **How we enforce it:** The Virtual GPIO Bus enforces hardware conflict rules, models the physical `P0` buzzer switch, and surfaces clear, educational diagnostic messages whenever a conflict occurs.

---

## 4. Smooth Path from Simulator to Real Robot
**Rule:** A working simulator program should transfer cleanly to a physical micro:bit V2 + Maqueen Lite with minimal or zero code changes.

- **In plain English:** Because our `maqueen.py` helper is written in 100% pure standard MicroPython — and because projects support multiple `.py` files — students can write raw `microbit`-only programs, use `maqueen.py`, OR write and `import` their own custom Python library files (`my_robot.py`), then export `.py` files or a single ready-to-flash `.hex` bundling `main.py` plus all imported modules directly onto a physical micro:bit V2.
- **What we NEVER do:** Lock student code into simulator-only functions or proprietary file formats.
- **How we enforce it:** Zero simulator-only imports in `maqueen.py` or in any of the 14+ built-in example missions.

---

## 5. Deterministic Time First, Smooth Visuals Second
**Rule:** The simulation runs on its own controlled **Virtual Clock** in fixed tiny steps (`dt = 2 ms`), independent of how fast or slow the user's computer renders graphics.

- **In plain English:** If you run the same Python program from the same starting spot twice — even on a slower laptop, in slow motion (`0.25×`), or in fast-forward (`4×`) — the robot follows the **exact same path**. The screen simply draws snapshots of what the simulation is doing at 60 frames per second.
- **What we NEVER do:** Tie physics speed or `sleep()` timing to unpredictable browser frame rates (`requestAnimationFrame` delta time).
- **How we enforce it:** Automated CI determinism tests run every mission twice and verify bit-for-bit identical final robot positions and hardware logs.

---

## 6. Never Freeze the Browser
**Rule:** Student code — even an accidental infinite loop like `while True: pass` — must never lock up the webpage or stop the user from clicking Pause or Stop.

- **In plain English:** Python and physics live inside a separate background thread (a **Web Worker**) so the editor, buttons, and canvas stay silky-smooth at all times. Clicking **Stop** halts even a runaway loop in milliseconds.
- **What we NEVER do:** Run user Python loops directly on the browser's main UI thread.
- **How we enforce it:** Dedicated Simulation Web Worker + `SharedArrayBuffer` instant control flags, verified by automated Playwright responsiveness tests on infinite loops.

---

## 7. Clean Separation of Brain, Body, and Screen
**Rule:** Keep the simulation engine completely separate from the user interface so each part can be tested, upgraded, or replaced independently.

- **In plain English:** All core simulation code (MicroPython runner, virtual electronics, physics, arena sensors) lives in `src/sim/` and has **zero** React, HTML, Canvas, or browser-window code inside it. That means:
  1. We can run hundreds of automated tests in seconds without opening a browser.
  2. We can later swap in a 3D Three.js view or add Maqueen Lite V5 / Maqueen Plus profiles without rewriting physics or Python execution.
- **What we NEVER do:** Mix React state, Canvas drawing code, or Web Audio calls into hardware or physics files.
- **How we enforce it:** Strict directory boundaries (`src/sim/` must pass Node.js Vitest with zero DOM globals) and versioned `BoardProfile` / `CalibrationProfile` schemas.

---

## 8. Accuracy Over Flashiness — With Controlled Realism
**Rule:** Prioritize trustworthy sensor readings and clear hardware feedback over fancy visual effects, and let students toggle between Ideal and Realistic physics.

- **In plain English:** Beginners learning their first square-drive or line-following loop benefit from **Ideal Mode** (default: crisp response, no unexplained drift). Once they master the basics, a **1-click toggle to Realistic Mode** introduces real-world robotics challenges — motor breakaway deadzone (why `speed = 20` stalls), inertia lag, battery voltage sag, and slight left/right motor mismatch — teaching *why* sensors and feedback loops matter.
- **What we NEVER do:** Hide approximations or pretend simulated physics matches physical friction 100% without calibration.
- **How we enforce it:** Separate Robot Viewport and Hardware Dashboard (so every LED, motor, servo, and sensor is unmistakably readable), explicit Ideal/Realistic presets, and documented calibration parameters.

---

## 9. Never Fail Silently
**Rule:** Every invalid hardware command, missing I2C device, pin conflict, or unsupported API must either raise the authentic MicroPython error or log a clear diagnostic message.

- **In plain English:** If a program writes to an I2C address where no device is attached, it raises `OSError(19)` just like a real micro:bit. If a student plugs an expansion sensor into `P0` while the buzzer switch is ON, the simulator tells them clearly *why* it conflicts.
- **What we NEVER do:** Quietly ignore unsupported calls and leave the student wondering why nothing happened.
- **How we enforce it:** Authentic error codes in the Virtual I2C/GPIO buses, live Hardware Event Log with source-line attribution, and an in-app Compatibility Matrix.

---

## 10. Local-First, Lightweight & Open
**Rule:** Everything runs locally in the browser with no accounts, no cloud backend, minimal dependencies, and clear open-source licensing.

- **In plain English:** Students can open the app locally (or from a static webpage), write code, save projects and custom tracks in the browser, and export `.py`/`.hex` files — completely privately and offline-ready.
- **What we NEVER do:** Add unnecessary server backends, heavyweight engines when simple code is cleaner, or undocumented third-party dependencies.
- **How we enforce it:** Pure static Vite bundle, IndexedDB local storage, explicit license tracking for all dependencies, and automated regression tests for all 14+ missions.

---

## 11. Calm Progressive Disclosure, First-10-Seconds Clarity & Non-Destructive Deep-Links *(Added in v1.1)*
**Rule:** Present a calm, approachable studio workspace by default (progressive disclosure over permanent visual clutter), keep learning guides re-triggerable anytime, and never silently overwrite a student's unsaved code via deep-links.

- **In plain English:** Robotics workbenches overwhelm beginners when 40+ controls and neon borders compete for attention at once. We default to our calm **`Paper Lab` (Light)** theme (with 1-click **`Night Lab` Dark** toggle) and a spacious **2-pane layout** (Code + Arena), let the Hardware Dashboard do a single gentle first-visit peek before tucking into a right-edge tab with live activity dots (dynamically resizing Code & Arena side-by-side when opened so nothing is ever covered, and auto-opening for micro:bit/IR/buzzer missions), keep the Arena Builder behind **`Edit Arena`**, consolidate secondary actions into **`Learn ▾`** and **`Project ▾`**, add hover tooltips to every button, greet newcomers with a minimal 2-choice splash, and reserve deep tab walkthroughs for an optional **Workbench 102** tour. Whenever a QR link or 101 snippet replaces custom code, the previous draft is automatically saved under `Project → Saved → Auto-Backup: Previous Draft`.
- **What we NEVER do:** Force unskippable onboarding popups, hide learning guides after first dismissal, crowd the header with competing neon outlines, or silently destroy unsaved student programs when a URL parameter loads a mission.
- **How we enforce it:** Scoped `:root[data-theme="light"]` CSS-variable theming + CodeMirror `Compartment` switching, `Learn ▾` / `Project ▾` menus, `isCustomWorkspaceFiles()` auto-backup protection, and automated tests running every Learn 101 snippet in headless MicroPython WASM.

---

## 12. Active Learning Over Passive Demos *(Added in v1.2)*
**Rule:** Default guided missions to scaffolded **Challenge Mode** with progressive hints and outcome-based verification, while keeping full solutions safely accessible without ever losing student drafts.

- **In plain English:** Clicking Run on finished code creates an "illusion of competence" — writing even 5 lines of logic yourself builds lasting understanding. Every mission starts in **Challenge Mode** (`# TODO:` starter + 3-tier hints + live green goal checkmarks), verifies real physical/hardware outcomes rather than rigid code string matching, and preserves each student's typed Challenge code per mission whenever they peek at **Solution** mode.
- **What we NEVER do:** Grade students with brittle regex/string checks on their Python source, lock teachers/learners out of viewing reference solutions, or wipe student edits when toggling between Challenge and Solution.
- **How we enforce it:** Pure DOM-free `MissionVerifier` checking actual `SimulationSnapshot` + `I2C` + `Audio` + `Arena` outcomes, IndexedDB `missionDrafts` per mission, and automated 17×2 Vitest tests proving all 17 Solutions pass 100% of goals while all 17 untouched Challenge scaffolds never falsely pass.

---

## 13. Intrinsic, Kind Motivation Without Punitive Anxiety *(Added in v1.3)*
**Rule:** Reward genuine engineering mastery and steady habits with calm, local-first progression — never manipulative dark patterns, streak guilt, or mandatory accounts.

- **In plain English:** School-age learners have exams, sports, and weekends. Our **Kind Daily Streak** builds in **2 automatic rest days every Mon–Sun week** alongside a **Weekly Builder Streak** for club/weekend builders, while **3-Star Mastery** (`★☆☆` Solution → `★★☆` Challenge → `★★★` Solo Master) and **10 Milestone Badges** celebrate real coding milestones rather than mindless clicks. Everything stays private in local IndexedDB with non-destructive `.json` Export/Merge Backup for switching devices.
- **What we NEVER do:** Reset a student's momentum over a weekend off, gate features behind XP or logins, or add distracting popups/leaderboards that interrupt coding flow.
- **How we enforce it:** Pure DOM-free `ProgressionEngine` unit-tested across week/year boundaries and non-destructive merge imports, compact header pill fitting on one 47px row at `1280×800`, and silent startup badge hydration so reloads never spam fake unlock toasts.

---

## Revision History

| Date | Phase | Summary of Changes |
|---|---|---|
| 2026-12-28 | Pre-Phase 0 | Initial 10 core design principles established following architecture review. |
| 2026-12-28 | Pre-Phase 0 | Clarified raw `microbit`-only execution (no `maqueen.py` required) and promoted multi-file custom student library imports into MVP (ADR-010). |
| 2026-12-29 | Phase 3 | Removed personal name references for general student/educator use; validated Principles #1–#10 across Phases 1–3 (`44 / 44` automated tests passing). |
| 2026-12-30 | Phase 5 (v1.0) | Completed all 5 phases honoring all 10 principles (`53 / 53` automated tests passing, offline `.hex` export verified round-trip, in-app Compatibility Matrix & 17 guided missions live). |
| 2026-12-31 | v1.1 | Added Principle #11 (Calm Progressive Disclosure, First-10-Seconds Clarity & Non-Destructive Deep-Links) with Paper Lab/Night Lab themes, Hardware 101, Tours 101/102, dynamic-resize Hardware drawer & QR deep-links (`62 / 62` tests passing). |
| 2027-01-01 | v1.2 | Added Principle #12 (Active Learning Over Passive Demos) with Challenge Mode default, 3-tier progressive hints, safe per-mission draft preservation & live outcome-based goal verification (`71 / 71` tests passing after v1.2 bug audit). |
| 2027-01-01 | v1.3 | Added Principle #13 (Intrinsic, Kind Motivation Without Punitive Anxiety) with 5 Skill Tracks, 3-Star Mastery, 2-rest-day Kind Daily + Weekly Streaks, 12-week heatmap, 10 badges & portable `.json` backup (`79 / 79` tests passing after v1.3 bug audit). |
