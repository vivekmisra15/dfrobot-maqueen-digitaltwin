# Build Progress & Learning Log

> **What this document is:** Our technical engineering journal for the DFRobot Maqueen Lite Digital Twin project. It records what we built at each milestone, what automated & live browser tests passed, which bugs surfaced during audits, and the real-world engineering lessons we learned along the way.
>
> **Companion docs:**
> - Plain-English guide for non-technical readers: [ARCHITECTURE_AND_PLAN_GUIDE.md](./ARCHITECTURE_AND_PLAN_GUIDE.md)
> - Core rules of the road: [DESIGN_PRINCIPLES.md](./DESIGN_PRINCIPLES.md)
> - Architectural decisions & rationale: [DECISION_LOG.md](./DECISION_LOG.md)
>
> **Last updated:** 2027-01-01 (v1.3 Complete & Verified)

---

## Milestone Scorecard

| Phase | Scope | Status | Automated Tests | Live Browser QA |
|---|---|---|---|---|
| **Pre-Phase 0** | Architecture review, hardware research (`ROB0148` V4.2 vs V5/Plus), living docs | Complete | — | — |
| **Phase 0** | MicroPython WASM, Web Worker + SAB, loop interruption & pulse timing spikes | Complete | Verified in Phase 1 suite | Verified (`Worker + SAB`) |
| **Phase 1** | BBC micro:bit V2 MicroPython Workbench, multi-file editor, V2 SVG & audio | Complete & Audited | `21 / 21` Vitest tests | Passed (0 console errors) |
| **Phase 2** | Maqueen Lite 4.2 electronics (`0x10`, GPIO, NEC IR, Gravity), `maqueen.py`, Dashboard | Complete & Audited | `32 / 32` Vitest tests | Passed (0 console errors) |
| **Phase 3** | Differential-drive physics, floor/obstacle sensors & 2D Arena Viewport *(MVP)* | Complete & Audited | `44 / 44` Vitest tests | Passed (0 app errors) |
| **Phase 4** | Interactive Environment Builder & 6 preset courses | Complete & Audited | `50 / 50` Vitest tests | Passed (0 app errors) |
| **Phase 5** | Debugging workbench, Single-Step, 17 missions, Compat Matrix & `.hex` export | Complete & Audited | `54 / 54` Vitest tests | Passed (0 console errors) |
| **v1.1 / v1.1.1** | Paper Lab/Night Lab themes, Hardware 101, Tours 101/102, dynamic Hardware drawer & QR deep-links | Complete & Deployed | `62 / 62` Vitest tests | Passed (0 console errors) |
| **v1.2 / v1.2.1** | Challenge Mode default, 3-tier hints, per-mission drafts & live goal verification | Complete & Audited | `71 / 71` Vitest tests | Passed (0 console errors) |
| **v1.3** | Local-first Gamification: 5 Skill Tracks, 3-Star Mastery, Kind Streaks (2 rest days/wk), 12-wk Heatmap, 10 Badges & `.json` Backup | Complete & Audited | `79 / 79` Vitest tests | Passed (0 console errors) |

---

## Chronological Engineering Log

### 2026-12-28 — Pre-Phase 0: Architecture Review & Scope Refinement (`ADR-001`–`ADR-010`)
- Independently researched DFRobot Maqueen Lite V4.2 (`ROB0148`), `DFRobot/pxt-maqueen`, `microbit-foundation/micropython-simulator` (legacy V1), and `microbit-foundation/micropython-microbit-v2-simulator` (V2 `iframe`).
- Confirmed that stock V2 simulator embedding cannot expose external I2C `0x10`, pins `P8`/`P12`–`P16`, NeoPixel buffers, `machine.time_pulse_us`, or a deterministic virtual clock — locking in **upstream MicroPython WASM + Virtual micro:bit V2 HAL inside a Web Worker** (`ADR-002`, `ADR-003`).
- Confirmed first-class support for raw `microbit`-only programs (without `maqueen.py`) and pulled **Multi-File Student Projects** (custom `.py` library imports) forward into Phase 1 (`ADR-010`).

---

### 2026-12-28 — Phase 0 & Phase 1 Complete: BBC micro:bit V2 MicroPython Workbench (`ADR-011`)
- **Built:** Vite + React + TypeScript workbench, CodeMirror 6 multi-file Python editor (`main.py` + `+ New Module` + `.py` import/export + IndexedDB Save/Load), `VirtualClock` (`dt = 2 ms`), `MicroPythonRunner` (`@micropython/micropython-webassembly-pyscript` v1.27.0, `194 KB` gzipped WASM), `VirtualGPIOBus`, `VirtualI2CBus`, `MicrobitV2Device`, interactive micro:bit V2 SVG dashboard, Environment Sensor sliders, Console/Pins/I2C/Events drawer, and Web Audio speaker synthesis.
- **Verification:** `17 / 17` automated Vitest tests passing in ~350 ms + live browser QA at `http://localhost:5173/` (`Worker + SAB` active, 0 console errors).
- **Technical lessons caught by early probes & tests:**
  1. **Never throw JS errors across WASM:** Exceptions thrown inside `registerJsModule` callbacks unwind out of WASM instead of becoming catchable Python exceptions. Returning integer status codes (`-19` for `ENODEV`, `1` for stop) and raising authentic `OSError`/`SimStopError` on the Python side ensures `except` and `finally:` blocks always run cleanly.
  2. **Built-in C modules beat `sys.path`:** MicroPython's built-in C `utime`/`time` returned real wall-clock milliseconds until we explicitly replaced `sys.modules['utime']` and `sys.modules['time']` with our `VirtualClock`-backed module — instantly restoring bit-for-bit determinism.
  3. **Zero-line-shift loop checkpoints:** Prebuilt MicroPython WASM compiles without `sys.settrace`. Wrapping `while` and `for` headers on the exact same physical line keeps bare `while True: pass` loops stoppable in milliseconds while preserving exact traceback line numbers — with zero custom C compilation.
  4. **`mp.runPython()` multi-line return value is `null`:** Captured execution outcomes and exact tracebacks cleanly via `io.StringIO()` + `_sim_hal.set_run_outcome(...)`.

---

### 2026-12-29 — Phase 1 Full Core & UI Audit + Remediation (`ADR-014`)
- Triggered by user testing Example 1 (`Buttons, Display & Speaker`) and asking for a full audit of both `src/sim/` and the React Workbench UI.
- **Verification:** Expanded to `21 / 21` Vitest tests + live browser QA passing with 0 console errors.
- **Bugs caught & fixed:**
  - **Built-in melody crash (`music.DADADADUM`):** Octave-qualified rests like `"r4:2"` raised `ValueError`. Fixed `_parse_notes` to parse `r` / `r<octave>` rests and update the active octave.
  - **Continuous pitch & playback speed audio sync:** Fixed `music.pitch(freq, -1)` tracking (`activeToneContinuous`) and scaled Web Audio note durations by `SPEED_PERCENT` (`0.25×`–`4×`).
  - **Scroll timing & `Image` operators:** Removed dead blank initial frame on `display.scroll()`, fixed `"GO!"` getting cut off mid-scroll in Example 1, guarded `display.scroll("")`, and added `Image` `+`, `-`, `*`, and `.crop()`.
  - **Button & gesture fidelity:** Separated `was_pressed()` and `get_presses()` counters (matching real micro:bit V2 firmware), and held injected transient `shake` gestures for 300 ms so `current_gesture()` / `is_gesture()` work reliably alongside `was_gesture()`.
  - **Partial stdout flushing:** Switched to `linebuffer: false` with a UTF-8 byte-stream accumulator flushing on `sleep()` and exit so `print(..., end="")` is never lost.
  - **Worker/UI hardening:** Added monotonic `runId` filtering against stale stopped-run messages, eliminated a duplicate stop-callback race, isolated per-tab CodeMirror `EditorState` so Undo/Redo never bleeds across files, fixed Console flex clipping + auto-scroll past 500 entries + `+N` unread badge + auto-switch on Python errors, and added `onPointerCancel` on SVG buttons.

---

### 2026-12-29 — Phase 2 Complete: Maqueen Lite 4.2 Virtual Electronics & `maqueen.py` (`ADR-012`)
- **Built:** Versioned `BoardProfile` (`maqueen-lite-v4.2`), virtual I2C `0x10` coprocessor (Left/Right motors `0x00`/`0x02`, contiguous dual-motor writes, Servo `S1`/`S2` `0x14`/`0x15`, firmware version `0x32`/`0x33` `"V4.2"`), direct-GPIO Maqueen peripherals (headlights `P8`/`P12`, 4× WS2812 RGB `P15`, `P0` passive buzzer gated by physical slide switch + V2 dual-audio routing, line sensors `P13`/`P14`, HC-SR04 ultrasonic `P1`/`P2`, authentic 32-bit active-low NEC IR pulse trains on `P16`), Gravity expansion ports (`P0`–`P2`, external I2C `0x48`), strict pin-conflict detection, 100% pure-MicroPython `maqueen.py`, dedicated **Maqueen Lite 4.2 Hardware Dashboard**, **21-Key Virtual NEC IR Remote**, and **Hardware Configurator**.
- **Verification:** `29 / 29` Vitest tests + live browser QA across Showcase, Raw I2C Motors, live NEC IR decoding, and Pin `P0` conflict detection.
- **Technical lesson caught by live browser QA (`ADR-012`):**
  - `VirtualGPIOBus.measurePulseUs()` originally slept in a single 100 ms block when no pulse was queued yet, causing live NEC IR remote clicks arriving mid-wait to expire unseen before the next poll. Changing `measurePulseUs()` to poll tick-by-tick (`dt = 2 ms`) made live IR remote decoding immediate and 100% reliable.

---

### 2026-12-29 — Phase 2 Bug Review & Hardening (`ADR-013`)
- Completed a thorough line-by-line review of all Phase 2 HAL, SAB, Store, and UI modules.
- **Verification:** Expanded to `32 / 32` Vitest tests + live browser QA passing with 0 console errors.
- **Bugs caught & fixed:**
  - **Mid-run hardware config toggles (`ADR-013`):** Packed `HardwareConfig` into `SAB_SLOTS.MAQUEEN_HW_FLAGS` so toggling the `P0` Buzzer slide switch, plugging/unplugging HC-SR04, or enabling external I2C `0x48` takes effect **within 2 ms while Python is running** (previously queued behind synchronous execution).
  - **Live PWM pitch sweeps on `P0`:** `VirtualGPIOBus.setAnalogPeriodUs()` now notifies listeners when PWM is active so `pin0.set_analog_period_microseconds(...)` sweeps update buzzer frequency immediately.
  - **Pin idle & read-back accuracy:** Fixed `VirtualGPIOBus.readDigital()` / `measurePulseUs()` so `P16` accurately reports idle HIGH (`1`) before and after NEC IR frames, and `P0`/`P1`/`P2` preserve normal digital read-back when no Gravity input is attached.
  - **Persistence & UI polish:** Persisted `hardwareConfig` in IndexedDB (surviving reloads and simulation resets), added inline pin-conflict banners inside `IR & Config`, bound Maqueen Dashboard SVG indicators to live simulation snapshots (future-proofing Phase 3), and added the amber `custom` badge on student-created `maqueen.py` override tabs.

---

### 2026-12-29 — Phase 3 Complete: Deterministic 2D Physics, Live Environment Sensors & 3-Pane Arena MVP (`ADR-015`)
- **Built:**
  - **Headless Physics & World Core (`src/sim/physics/`, `src/sim/world/` — 100% DOM-free):**
    - `CalibrationProfiles.ts`: Typed `RobotGeometry` (`43 mm` wheels, `74 mm` track width, `85×85 mm` shell, line sensors `+30 mm` fwd / `±8 mm` lateral, ultrasonic `+42 mm` fwd / `±15°` / 9 rays) plus `Ideal` and `Realistic Maqueen` (`deadzonePwm = 32`, `65 ms` inertia lag, `4.2 V`, `L=1.0 / R=0.965` gain, `±0.3 cm` deterministic noise) presets.
    - `DifferentialDrive.ts`: Fixed-timestep (`dt = 2 ms`) RK2 midpoint kinematics (`omega = (vL - vR) / trackWidthMm`), wheel rotation angle tracking, odometer, path trail recording, and body-frame acceleration + bumper collision shock calculation.
    - `CollisionSolver.ts`: Iterative MTV circle-vs-wall, circle-vs-AABB, and circle-vs-circle solver with smooth wall sliding and impact speed computation.
    - `WorldScene.ts` & `presets.ts`: `2 mm/px` `Uint8Array` grayscale reflectance raster + capsule stroke rasterizer and 3 starter courses (`open-practice`, `curved-line-track`, `obstacle-course`).
    - `SensorSamplers.ts`: 5-point spot reflectance sampler for `P13`/`P14` (`< 128` → `0` black, `≥ 128` → `1` white) and 9-ray `±15°` ultrasonic raycaster with deterministic hashed noise.
  - **Engine, IMU & Live SAB Coupling:** Wired physics stepping into every `2 ms` `VirtualClock` tick; added `SAB_SLOTS.PHYSICS_MODE` and `SAB_SLOTS.SENSOR_SOURCE_MODE` so `Ideal ↔ Realistic` and `Live Arena ↔ Manual Bench` toggle live mid-run (<2 ms); coupled robot heading into `compass.heading()` (default `-1` Auto mode) and wall impacts into micro:bit V2 `accelerometer` + `'shake'` gesture.
  - **3-Pane Workbench & 2D Arena Viewport (`ArenaViewport.tsx`, `App.tsx`):** Upgraded to Left (Code + Drawer) / Center (DPR-scaled HTML5 Canvas 2D Arena with offscreen WYSIWYG floor cache, live wheel treads, headlights, 4× RGB halos, Servo S1 arm, `P13`/`P14` spots, translucent ultrasonic cone & telemetry strip) / Right (Hardware Dashboard), plus 3 new driving starter missions (11 total examples).
- **Verification:** `43 / 43` automated Vitest tests passing in ~760 ms (adding `5` unit tests in `physicsAndSensors.test.ts` and `6` end-to-end MicroPython WASM driving mission tests in `drivingMissions.test.ts`: deterministic Square Drive, raw I2C `Left=50/Right=20` Ideal vs Realistic deadzone behavior, autonomous Black Line Follower, autonomous Obstacle Avoidance with 0 collisions, collision IMU coupling, and live SAB physics toggle).
- **Live Browser QA & Polish:** Verified all 3 driving missions + live `Realistic` toggle at `1440×900` (`Worker + SAB`, 0 console/runtime errors). Fixed 4 minor visual items spotted in QA screenshots: motor label spacing in the `360px` right pane, `4× RGB Underglow` SVG caption clearance below the chassis rim, single-line non-wrapping Drawer tab bar in the `480px` left pane, and `requestAnimationFrame`-throttled `ResizeObserver` redraws.

---

### 2026-12-29 — Phase 3 Comprehensive Bug Review & Remediation
- Completed a full line-by-line review of all Phase 3 physics, sensor, worker, store, and UI interactions (`44 / 44` Vitest tests passing).
- **Bugs caught & fixed:**
  1. **Mid-run & paused `Start Pose` / mode toggles:** Added `SAB_SLOTS.RESET_POSE_SEQ` and `VirtualClock.onPausedPoll` so clicking **`Start Pose`**, toggling **`Ideal ↔ Realistic`**, **`Live Arena ↔ Manual Bench`**, or **`Buzzer P0`** applies immediately whether Running, Paused, or Idle.
  2. **Switching Arena while Running:** `WorkerController.setArenaScene()` now stops an active run cleanly before switching courses so the new Arena renders immediately.
  3. **`Reset` button while Running/Paused wiping Speed/Config/Physics:** Updated `WorkerController.reset(preserve)` to re-apply preserved `speedPercent`, `hardwareConfig`, `physicsMode`, and `sensorSourceMode` *inside* the post-stop callback right after `initDefaultControlState()`.
  4. **Starter mission stuck in `Manual Bench`:** `loadStarterProject()` now automatically restores `sensorSourceMode = 'live_arena'` whenever an arena-paired driving example is loaded.
  5. **Phantom speed while blocked against walls:** `DifferentialDrive.commitStep()` now reports true post-collision ground speed (`0.0 cm/s` when blocked nose-first) while motor gauges accurately continue showing commanded PWM.
  6. **HC-SR04 pillar surface contact raycast:** Fixed `intersectRayCircle()` when the transducer touches/slightly overlaps a circular pillar (`c <= 0`) to return `0` (`2.0 cm`) instead of the far exit intersection (~`11.6 cm`).
  7. **Manual Bench controls while Idle & live-state toggle:** Triggered `publish_snapshot` on `setSensor()` when idle/paused so Manual Bench sliders & P13/P14 buttons update the Maqueen SVG immediately even when stopped, and flipped `!liveVal` (syncing the opposite sensor) on click.
  8. **Floor cache & header polish:** Added monotonic `WorldScene.floorRevision` to `ArenaSnapshot` for guaranteed WYSIWYG cache invalidation on stroke edits, and widened the header project title input (`w-52 xl:w-64` + tooltip).

---

### 2026-12-29 — Phase 4 Complete: Interactive Environment Builder, Live `WorldMutationBus` & 6 Courses (`ADR-016`)
- **Built:**
  - **6 Built-In Courses (`src/sim/world/presets.ts`):** Expanded from 3 to all 6 courses (`open-practice`, `straight-line-track`, `curved-line-track`, `obstacle-course`, `maze` with matte-black goal ring, `multi-object-nav`), plus `4. Corridor Maze Navigator` starter (`12` total examples).
  - **Lock-Free Live `WorldMutationBus` (`src/sim/world/WorldMutationBus.ts`):** 4 KB SPSC `SharedArrayBuffer` ring buffer (`128` slots × `8` floats) enabling mid-run `DRAW_CAPSULE`, `UPDATE_OBSTACLE`, `ADD_OBSTACLE`, `DELETE_OBSTACLE`, `SET_START_POSE`, and `CLEAR_FLOOR` edits to apply inside `SimulationEngine` within `≤ 2 ms` — without stopping running MicroPython loops!
  - **Interactive 2D Arena Builder (`ArenaViewport.tsx` & `useSimulatorStore.ts`):** Tool strip (`Move`, `Tape` with `16/22/34/48 mm` widths, `Erase`, `+ Block`, `+ Pillar`, `Start`), live canvas brush/placement previews, drag-to-move & corner/edge resize handles, `Delete`/Backspace obstacle removal, 30-step Undo stack, Clear Tape, Reset Course, IndexedDB `Saved Custom Courses`, and `.arena.json` Export/Import.
- **Verification:** `49 / 49` Vitest tests passing in ~580 ms (new `tests/integration/environmentBuilder.test.ts` validating all 6 courses, ring buffer wrap-around, live mid-run obstacle add/drag/delete HC-SR04 sensing, live mid-run floor tape paint/clear `P13`/`P14` sensing, and full autonomous Corridor Maze completion with `0` hits).
- **Live Browser QA (`http://localhost:5173/` at `1440×900`):** Verified zero console errors, `Worker + SAB`, all 6 courses, autonomous `Corridor Maze Navigator` hitting the goal ring in `18.021s` (`Dist: 322.8 cm`, `Hits: 0`), live tape painting (`Line: L=0 R=0`), `+ Block`/`+ Pillar` placement & drag updating ultrasonic readings live, and saving `★ QA Custom Track` to IndexedDB. Applied final polish for narrow obstacle text fitting (`maxWidth`), ultrasonic label vertical clearance, inline save input width, and single-row desktop header width.

---

### 2026-12-30 — Phase 4 Comprehensive Bug Review & Remediation
- Completed a full line-by-line review of Phase 4 `WorldScene`, `WorldMutationBus`, `presets`, `SimulationEngine`, `useSimulatorStore`, and `ArenaViewport` (`50 / 50` Vitest tests passing).
- **Bugs caught & fixed:**
  1. **Stale floor canvas after consecutive `Undo` clicks (`floorRevision` collision):** `WorldScene.floorRevision` previously started at `0` on each `new WorldScene()`, so clicking `Undo` twice in a row produced `floorRevision = 1` twice for the same `sceneId`, causing `ArenaViewport`'s offscreen floor cache to skip redrawing! Changed `floorRevision` to a globally monotonic sequence (`globalFloorRevisionSeq`) so no two floor states can ever collide.
  2. **Duplicate custom obstacle IDs after page reload/save:** Replaced ephemeral `customObstacleSeq = 1` with `nextCustomObstacleNum(obstacles)` scanning existing `obs-custom-*` IDs, preventing duplicate IDs and false collision highlights after reloads or course imports.
  3. **Phantom Undo entries on click-to-select:** Deferred `pushArenaUndoSnapshot()` in `ArenaViewport.tsx` until actual drag/resize movement (`undoPushed` flag on `DragSession`) so selecting an obstacle without moving it never pollutes the Undo stack.
  4. **`Start Pose` visual freeze after a Python `error`:** Updated `SimulationEngine.applyWorldMutationInternal(SET_START_POSE)` to sync robot pose whenever `status !== 'running' && status !== 'paused'` (covering `error` as well as `idle`/`stopped`).
  5. **Edge-clamped `Start` tool aiming offset:** Clamped `anchorX`/`anchorY` to `[45, widthMm - 45]` / `[45, heightMm - 45]` on `pointerDown` so heading aiming rotates cleanly around the true clamped robot center.
  6. **Malformed `.arena.json` import / IndexedDB crash guard:** Added strict `sanitizeSceneDefinition()` in `presets.ts` validating dimensions, finite `startPose`, obstacles, and strokes across imports and IndexedDB hydration.
  7. **Freehand painting density & Builder button clarity:** Tuned freehand tape sample interval (`4 mm → 7 mm`) for lighter strokes and renamed Builder's `Reset` button to **`Reset Course`** so it is clearly distinct from top-bar `Reset`.

---

### 2026-12-30 — Phase 5 Complete (v1.0 Release): Debugging Lab, Single-Step, Telemetry Charts, 17 Guided Missions, Compat Matrix & `.hex` Export (`ADR-017`)
- **Built:**
  - **Single-Step Debugger & Source-Line Attribution (`instrumentPython.ts`, `VirtualClock.ts`, `MicroPythonRunner.ts`, `PythonEditor.tsx`):** Upgraded to 3-tier compile-safe same-line statement/branch hooks (`__sim_line`), `STEP_ONCE` + `pauseOnNextLine` stepping, CodeMirror active/paused/jump line decorations, and clickable `file:line` jump buttons on every **I2C** and **Events** row.
  - **Real-Time Telemetry Charts (`TelemetryPanel.tsx`, `SimulationEngine.ts`):** 50 ms ring buffer (160 samples = 8 s window) plotted as lightweight SVG strip charts comparing Left/Right Motor Commanded PWM vs. Actual Wheel Speed plus HC-SR04 Ultrasonic & `P13`/`P14` Line triggers.
  - **17 Guided Missions (`starterProjects.ts`, `MissionsModal.tsx`):** Complete curriculum covering all 14 brief missions + Multi-File Custom Library, Full Hardware Showcase, and Infinite Loop Safety — each with Goal, Hardware Used, Expected Behavior, What to Observe, category filters, and 1-click Load / Load & Run.
  - **In-App Compatibility Matrix (`compatibilityMatrix.ts`, `CompatibilityModal.tsx`):** 23-row filterable table (`Full`, `Approximation`, `Not Yet`) plus transparent Documented Simulation Limits.
  - **Offline Client-Side BBC micro:bit V2 `.hex` Export (`microbitHexExport.ts`, `@microbit/microbit-fs`, `public/firmware/micropython-microbit-v2.hex` v2.1.2 MIT):** Auto-bundles `main.py`, custom student `.py` modules, and built-in `maqueen.py` (when imported and not overridden) into a real flashable micro:bit V2 `.hex` completely offline in the browser.
- **Bugs Caught During Phase 5 Testing:**
  1. **`finally:` interrupted by `__sim_line()` after `SimStopError`:** Fixed in `VirtualClock.ts` via `stopUnwinding` + 500-statement cleanup budget so `finally:` motor-stop and logging blocks always run cleanly on Stop.
  2. **Missing `Image.MUSIC_QUAVER` / `Image.MUSIC_QUAVERS`:** Added official MIT BBC micro:bit V2 bitmaps to `pyModules.ts`.
  3. **Header row wrapping at `1440px`:** Compacted header subtitle, project input width, and `Worker + SAB` badge (`whitespace-nowrap`) for a clean single-row desktop header.
- **Verification:** `53 / 53` automated Vitest tests passing in `1.53 s` across 8 test suites (including executing all 17 Guided Missions in real MicroPython WASM, exact I2C source-line attribution, telemetry recording, and `.hex` binary round-trip filesystem extraction) + live browser QA at `1440×900` verifying Single-Step, clickable I2C source jump, live SVG telemetry charts, Missions & Compatibility modals, and `.hex` download (`1.3 MB`) with **0 console errors**.

---

### 2026-12-30 — Phase 5 Comprehensive Bug Review & v1.0 Hardening
- Completed a full line-by-line review of all Phase 5 debugger, telemetry, modal, `.hex` export, and physical `maqueen.py` portability paths (`54 / 54` Vitest tests passing).
- **Bugs caught & fixed:**
  1. **20 Hz snapshot & CPU churn while Paused (`VirtualClock.ts`):** Previously published a full snapshot on every 50 ms `Atomics.wait` timeout while paused. Now publishes once on pause entry and only on `WAKE_SIGNAL` changes (`waitRes !== 'timed-out'`), dropping paused idle CPU to 0% while keeping paused live edits instant.
  2. **Multi-file Single-Step tab following (`PythonEditor.tsx`):** Automatically switches the open editor tab when Single-Stepping enters an imported student `.py` module (e.g., `my_effects.py`) so the amber active-line highlight stays visible.
  3. **Stale green source-jump highlight (`useSimulatorStore.ts`, `PythonEditor.tsx`):** Clears `highlightedSource` on `run`/`reset`/project load and auto-clears the green jump highlight after 2.5 seconds.
  4. **Telemetry `No Echo` gap bridging, equal-speed overlap & short-run charts (`TelemetryPanel.tsx`, `SimulationEngine.ts`):** Replaced `<polyline>` with `<path>` break-on-`null` subpaths (showing real `No Echo` gaps instead of fake bridges), added `±0.8 px` visual offset so equal L/R PWM traces both stay visible, and recorded initial `t=0` + final telemetry samples for short runs.
  5. **`Load & Run Mission` race condition & modal `Escape` key (`MissionsModal.tsx`, `CompatibilityModal.tsx`, `useSimulatorStore.ts`):** Replaced `setTimeout(() => run(), 80)` with an atomic `loadStarterProject(id, autoRun)` flow, pre-selected the active mission on modal open, and added `Escape`-to-close keyboard support to both modals.
  6. **Subpath-safe `.hex` firmware URL, friendly overflow errors & toast timer overlap (`microbitHexExport.ts`, `App.tsx`):** Used `import.meta.env.BASE_URL` for firmware loading, added student-friendly filesystem-limit error formatting, and cleared prior toast timers via `toastTimerRef`.
  7. **Physical BBC micro:bit V2 `maqueen.py` hardening (`pyModules.ts`):** Initialized `pin0.write_analog(512)` before `pin0.set_analog_period_microseconds(period_us)` (matching real V2 CODAL PWM requirements), replaced `_rgb.fill(color)` with a universally compatible loop, and ensured `pin16` input init before `time_pulse_us`.

---

### 2026-12-31 — GitHub Pages Live Deployment (v1.0.0) & v1.1 Complete: Calm Studio UI, Light/Dark Themes, Interactive 101, Tour 102 & Book QR Deep-Links (`ADR-018`, `ADR-019`, `ADR-020`)
- **GitHub Pages Deployment (`6db36f5`, tag `v1.0.0`):**
  - Added configurable `VITE_BASE_PATH` in `vite.config.ts`, MIT `public/coi-serviceworker.js` for full Cross-Origin Isolation (`Worker + SAB`) on GitHub Pages, and `.github/workflows/deploy-pages.yml` running `typecheck` → `vitest` → subpath build → GitHub Pages deploy (verified live at `https://vivekmisra15.github.io/dfrobot-maqueen-digitaltwin/`).
- **Built in v1.1:**
  - **Dual-Theme Studio System (`src/index.css`, `index.html`, `PythonEditor.tsx`, `ArenaViewport.tsx`, `useSimulatorStore.ts`):** Added **`Paper Lab` (Light, default)** warm architectural linen/porcelain theme + 1-click **`Night Lab` (Dark)** toggle (`localStorage`-persisted, flash-free boot script, CodeMirror 6 `Compartment` light/dark syntax switching, warm paper Arena stage, and authentic matte-black physical SVG PCB cards).
  - **Calm Progressive-Disclosure Workbench & Hover Tooltips (`App.tsx`, `ArenaViewport.tsx`, `ConsoleAndLogsPanel.tsx`, `src/ui/common/Tooltip.tsx`):** Consolidated top bar into calm **`Missions`**, **`Learn ▾`**, **`Project ▾`** menus, 1-click Hardware Dashboard & Console collapse toggles, collapsed-by-default **`Edit Arena`** builder toggle, and viewport-clamped styled hover tooltips across every control.
  - **Minimal 2-Choice Welcome Splash + Tour 101 & User-Triggered Workbench 102 (`WelcomeModal.tsx`, `SpotlightTour.tsx`, `tourSteps.ts`):** Trimmed startup splash to 2 focused choices (*Interactive Hardware & MicroPython 101 Explorer* vs. *Skip 101 → 6-Step Guided Tour*), always reopenable from **`Learn ▾`**, plus a user-triggered 5-step **Workbench 102: Power Tools Tour**.
  - **Interactive Hardware & MicroPython 101 Explorer (`learn101Content.ts`, `Learn101Modal.tsx`):** Clickable SVG boards for **BBC micro:bit V2** (6 hotspots) and **DFRobot Maqueen Lite 4.2** (8 hotspots) with 1-click **"Try in Simulator"** runnable snippets + 4-card **MicroPython Quick Reference**.
  - **Deep-Link Contract & Auto-Backup Safety (`urlDeepLink.ts`, `useSimulatorStore.ts`, `MissionsModal.tsx`):** Permanent URL parser & QR link builder (`?m=9`, `?mission=`, `?a=`, `?physics=`, `?learn=`, `?tour=1`, `?autorun=1`, forward-compatible `?mode=`), automatic non-destructive backup to `Project → Saved → Auto-Backup: Previous Draft`, and **`Copy QR Link (?m=...)`** inside `Missions`.
- **QA Bugs Caught & Fixed Before Release:**
  1. Scoped Paper Lab tokens strictly to `:root[data-theme="light"]` (instead of bare `:root`) so `Night Lab` dark mode switches 100% of panels cleanly.
  2. Restricted `.btn-on-solid:not(:disabled)` strictly to active solid buttons and made `Left (P13)` / `Right (P14)` physical Black/White buttons theme-independent for crisp light-mode contrast.
  3. Suppressed dropdown button hover tooltips while menus are open (`disabled={openMenu === ...}`), fitted `1280×800` header & Console tabs on single clean lines, and removed global `Enter` / card-slide latency in `SpotlightTour.tsx`.
- **Verification:**
  - `npm run typecheck`: 0 errors.
  - `npm test`: **`62 / 62` Vitest tests passing across 10 test suites in `1.75 s`** — including 7 deep-link/draft-safety unit tests (`tests/unit/urlDeepLink.test.ts`) and headless MicroPython WASM execution of all 15 Learn 101 + Live Preview snippets plus both Tour 101 & Tour 102 assertions (`tests/integration/learn101Snippets.test.ts`).
  - Both root `npm run build` and GitHub Pages subpath `VITE_BASE_PATH=/dfrobot-maqueen-digitaltwin/ npm run build` succeeded cleanly.
  - **Live Browser QA (`http://localhost:5173/` at `1440×900` & `1280×800`):** Verified Paper Lab (Light) contrast, full Night Lab (Dark) switching, minimal 2-choice Welcome splash, single-row `1280×800` & `1440×900` headers, `Learn ▾` & `Project ▾` menus, Tour 101 & Workbench 102 completion, collapsible `Edit Arena` & Hardware panel, hover tooltips, deep-links, and **0 console errors**.

---

### 2026-12-31 — v1.1.1 Uplift: Calm 2-Pane Default + Dynamic-Resize Peek-and-Tuck Hardware Drawer (`ADR-020`)
- **Built (`App.tsx`, `MissionsModal.tsx`, `Learn101Modal.tsx`, `tourSteps.ts`):**
  - Switched default desktop layout to a spacious **2-pane Code + Arena workspace** (`lg:flex-[5]` / `lg:flex-[7]`) paired with a smooth **dynamic-resize right-edge Hardware Push-Drawer** (`w-0` ↔ `lg:w-[356px]`, `transition-[width,opacity] duration-300 ease-out`) so Code and the 2D Arena fluidly resize side-by-side whenever Hardware opens — **nothing is ever covered**.
  - Added a slim vertical **`◀ Hardware`** docked edge tab with 3 live peripheral activity dots (red = LEDs/headlights, green = motors spinning, amber = speaker/buzzer) when tucked away.
  - Implemented one-time first-visit gentle **Peek & Tuck** (`400 ms` delay after modals clear → `2.6 s` smooth side-by-side peek → auto-tuck, cancelled immediately if user hovers/clicks inside the drawer; persisted via `maqueen_sim_hw_peek_seen_v1`).
  - Added context-aware **Smart Auto-Open** so loading board-interactive missions (`1`, `4`, `12` opening straight onto `IR & Config`, `16`) or micro:bit/buzzer/servo 101 snippets automatically slides open the Hardware pane side-by-side.
- **Verification:** `tsc --noEmit` (0 errors), `62 / 62` Vitest tests passing (`1.77 s`), production subpath build clean (`1.68 s`), and live browser QA (`1440×900`) verifying first-load peek & auto-tuck, dynamic side-by-side resize (`Edit Arena right=1076px <= Hardware left=1084px` — zero overlap), single-row Arena controls in both 2-pane and 3-pane states, Mission 12 auto-opening straight to the 21-key IR remote, and **0 console errors**.

---

### 2027-01-01 — v1.2 Complete: Challenge Mode Default, 3-Tier Hints, Safe Solution Peek & Live Automated Goal Verification (`ADR-021`, `ADR-022`)
- **Built:**
  - **Outcome-Based Verification Engine (`src/sim/missions/MissionVerifier.ts`, `SimulationEngine.ts`):** Pure DOM-free `MissionRunAccumulator` folding `SimulationSnapshot`, `recentI2C`, `recentEvents`, `telemetry`, `ConsoleEntry[]`, and `AudioCommand` (`ingestMissionAudioCommand`) so rapid pulses between UI frames are never missed and both `maqueen.py` and raw `i2c.write`/GPIO solutions pass fairly.
  - **17 Mission Challenges (`src/content/missionChallenges.ts`):** Authored syntax-valid `# TODO:` starter scaffolds (`challengeFiles`), 3-tier progressive hints (*Concept → MicroPython API → Structure*), and 2–3 observable hardware/physics goals for every one of the 17 Guided Missions.
  - **Store & Persistence (`useSimulatorStore.ts`):** Added `activeMissionId`, `learningMode` (default `'challenge'` for missions & `?m=` links), `hintsRevealedCount`, per-mission IndexedDB `missionDrafts` (100% preserving student code across `Challenge ↔ Solution`), `completedMissions` persistence (`bestMode`, `fewestHints`, `passedRealistic` — v1.3-ready!), and live verification hooks inside `onSnapshot`, `onConsole`, and `onAudio`.
  - **Calm Mission Companion Strip & Upgraded Missions Modal (`MissionCompanionBar.tsx`, `MissionsModal.tsx`, `App.tsx`):** Single-row collapsible strip above the editor (`M#`, `Goals X/Y`, `Hints (0/3)`, `Challenge | Solution` with gentle 1-click confirmation, scrollable `max-h-52` Hints drawer, `Reset Starter`, and celebratory `Mission Complete! + Next: M#` banner). Upgraded `MissionsModal` with completion counts (`X/17 Completed`), green `✓` badges, primary **`Start Challenge`** button, **`Run Solution`**, and both **`QR Link (?m=…)`** and **`Solution Link`** copy buttons.
- **Verification:**
  - `npm run typecheck`: 0 errors.
  - `npm test`: **`69 / 69` Vitest tests passing across 12 test suites in `1.82 s`** — including 5 unit tests (`tests/unit/missionVerifier.test.ts`) and full 17×2 headless MicroPython WASM verification (`tests/integration/challengeModeVerification.test.ts`) proving **17 / 17 Full Solutions pass 100% of goals** AND **17 / 17 Challenge Scaffolds run with 0 syntax errors and 0 false passes**.
  - `VITE_BASE_PATH=/dfrobot-maqueen-digitaltwin/ npm run build`: clean production build (`1.69 s`).
  - **Live Browser QA (`http://localhost:5173/` at `1440×900`):** Verified 8/8 checks — clean Option 1-A landing, Challenge Mode default (`M2` `# TODO:` starter, untouched run stays `0/3`), progressive 3-tier hints, gentle Solution confirmation, live `3/3` completion banner + `1/17 Completed` badge in `Missions`, student Challenge code restored cleanly, `?m=9` (Challenge) & `?m=9&mode=solution` (Solution) deep-links, crisp contrast in both **Paper Lab (Light)** and **Night Lab (Dark)**, and **0 console errors**.

---

### 2027-01-01 — v1.2.1 Rigorous Bug Review & Remediation
- Completed a full line-by-line audit of all v1.1 and v1.2 runtime, persistence, verifier, onboarding, and tooltip code (`71 / 71` Vitest tests passing).
- **7 Real Bugs Caught & Fixed:**
  1. **`Reset` did not clear live mission checkmarks (`useSimulatorStore.ts`):** Resetting the simulator now clears `missionRunAcc`, `missionPassedInCurrentRun`, and resets `missionVerification` back to `0/N` (clearing any stale completion banner).
  2. **Page reload lost active Mission Strip & deep-link Challenge draft race (`useSimulatorStore.ts`):** Persisted `activeMissionId` and `learningMode` in `STORAGE_KEY_WORKSPACE`, and restored any existing IndexedDB Challenge draft cleanly if a `?m=...` deep-link hydrated before `missionDrafts` loaded (never overwriting student edits).
  3. **Audio-only final goal could miss completion (`useSimulatorStore.ts`):** `onAudio` now re-evaluates `evaluateMissionGoals` and records completion immediately when a V2 speaker or `P0` buzzer tone satisfies the final objective.
  4. **Fast multi-file module imports missed between UI snapshots (`SimulationEngine.ts`, `RuntimeProtocol.ts`, `MissionVerifier.ts`):** Added per-run `executedFiles: string[]` tracking on `SimulationSnapshot` so even a 0 ms helper function imported from `my_effects.py` is 100% captured regardless of UI frame cadence.
  5. **Mission 17 Goal 2 duplicated Goal 1 (`missionChallenges.ts`):** Tightened Mission 17 Goal 2 to require `acc.stoppedAfterRunning && acc.stdoutCount >= 3 && !acc.hadError`, genuinely verifying clean Stop + `finally:` handling.
  6. **First-visit Hardware peek timer race behind modals (`App.tsx`):** Opening any modal during the 400 ms peek delay now cleanly cancels the pending peek timer and re-arms it once modals close.
  7. **Sticky hover tooltips & narrow-header toast overlap (`Tooltip.tsx`, `App.tsx`):** Tooltips now dismiss cleanly on click, scroll, and `Escape`; floating toasts anchor at `bottom-4 right-4` so they never overlap top-bar buttons or dropdowns.
- **Verification:** Added 2 regression tests in `tests/unit/missionVerifier.test.ts` (`71 / 71` Vitest tests passing in `1.92 s`), clean production subpath build (`1.74 s`), and live browser QA (`5 / 5` checks passed, `0` console errors).

---

### 2027-01-01 — v1.3 Complete: Local-First Gamification, 5 Skill Tracks, 3-Star Mastery, Kind Streaks, 10 Badges & Portable JSON Backup (`ADR-023`)
- **Built:**
  - **Pure Progression Engine (`src/sim/progression/ProgressionEngine.ts`):** DOM-free module defining 5 Skill Tracks covering all 17 missions (`51 ★` max), 3-Star Mastery (`★☆☆` Solution / `★★☆` Challenge with hints / `★★★` Solo Master), DST-safe Kind Daily Streak (**2 automatic rest days per Mon–Sun week** + max 2 consecutive rest days), Weekly Builder Streak, 12-week Mon–Sun coding heatmap, 10 Milestone Badges, 5-tier Builder Rank XP, and schema-validated non-destructive `.json` Export/Merge Import.
  - **Store Persistence & Live Badge Toasts (`src/store/useSimulatorStore.ts`):** Persists `progression` (`activeDays`, `totalRuns`) in IndexedDB (`maqueen_sim_progression_v1`), logs an active coding day on every fresh `run()` or `stepOnce()`, silently seeds `knownEarnedBadgeIds` on startup, and fires live `badgeNotice` unlock alerts on run/step/mission completion.
  - **Progress Dashboard & Integrated Stars (`ProgressModal.tsx`, `App.tsx`, `MissionsModal.tsx`, `MissionCompanionBar.tsx`):** Added compact header Progress pill (`★ X/51` + `🔥 Nd` — verified single-row `47 px` header at `1280×800`), 3-tab `ProgressModal` (`Skill Tracks`, `Streaks & Activity`, `Badges & Backup`), star ratings + Realistic shields in `MissionsModal`, and star celebration in `MissionCompanionBar`.
- **QA & Rigorous Bug Audit Fixes Remediated Before Commit:**
  1. **React duplicate key `1` console warning on first-run badge unlock (`useSimulatorStore.ts`):** Assigned monotonically decreasing negative IDs (`systemConsoleIdSeq = -1, -2, ...`) to local system logs so `[Badge]`/`[Deep-Link]` entries never collide with positive Worker stdout IDs (`1, 2, ...`).
  2. **Day 1 mid-week rest-day false count (`ProgressionEngine.ts`):** Scoped `restDaysUsedThisWeek` strictly to days *after* the current streak started (fixing `"Used this week: 2/2"` showing on a new learner's Day 1 Friday — now accurately `0/2`).
  3. **Same-week multi-gap streak monotonicity (`ProgressionEngine.ts`):** Passed pending gap days between `latestActive` and `todayKey` into `measureStreakEndingAt(...)` so coding today always increases `currentDailyStreak` monotonically by `+1`.
  4. **Strict calendar date & mission ID import guards (`ProgressionEngine.ts`, `ProgressModal.tsx`, `MissionsModal.tsx`):** Rejected impossible dates (`2027-02-30`, `2027-13-01`) in `isValidDateKey()`, filtered stars/completions/imports strictly to the 17 `VALID_MISSION_IDS` (preventing `> 51★` or false `Maqueen Master` unlocks), and guarded file imports against oversized files (`> 1 MB`).
  5. **IndexedDB hydration race on `?autorun=1` / fast `Run` (`useSimulatorStore.ts`):** Tracked `progressionHydrated` and non-destructively merged any pre-hydrate runs/completions onto persisted IndexedDB records so saved streaks/runs are never overwritten and returning users never get duplicate startup badge toasts.
  6. **`exitActiveMission` persistence & non-dropping badge notices (`useSimulatorStore.ts`):** Persisted `activeMissionId: null` to `STORAGE_KEY_WORKSPACE` on Mission Strip exit (preventing exited missions from reappearing after page reload), deduplicated completion recording across `onSnapshot`/`onConsole`/`onAudio`, and concatenated concurrent `badgeNotice` unlocks.
- **Verification:**
  - `npm run typecheck`: 0 errors.
  - `npm test`: **`79 / 79` Vitest tests passing across 13 test suites in `1.93 s`** (8 unit tests in `tests/unit/progressionEngine.test.ts`).
  - `VITE_BASE_PATH=/dfrobot-maqueen-digitaltwin/ npm run build`: clean production build (`1.74 s`).
  - **Live Browser QA (`http://localhost:5173/` at `1280×800` Light & `1440×900` Dark):** Verified `47 px` single-row header, `Used this week: 0/2` on Day 1 Friday, Mission Strip exit surviving reload, `?m=2&mode=solution&autorun=1` preserving total runs & streak with zero duplicate toasts, and **0 console errors / React warnings**.
- **v1.3.1 UX Polish:** Updated `SpotlightTour.tsx` to measure actual rendered card height dynamically with a `28 px` bottom safe margin (fixing Workbench 102 Step 2 clipping on compact MacBook viewports — `Next` button verified `46.5 px` clear at `1280×720`) and added a contextual `"New to these pins & parts? [Explore 101 →]"` prompt inside the right Hardware drawer opening directly to Maqueen 101 or micro:bit V2 101.
