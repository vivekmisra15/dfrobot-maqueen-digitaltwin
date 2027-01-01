# Project Decision Log (ADRs)

> **What this document is:** A chronological record of every major architectural, hardware, and product decision made during the DFRobot Maqueen Lite Digital Twin project — including **what we chose**, **what else we considered**, **why we chose it**, and **what could make us revisit it**.
>
> **Living document:** A new entry is added whenever a key decision is made, revised, or validated by a technical spike.  
> **Last updated:** 2027-01-01 (v1.3 Release — ADR-001 through ADR-023)

---

## Decision Index

| ID | Date | Decision | Status | Phase |
|---|---|---|---|---|
| [ADR-001](#adr-001-default-hardware-target--strict-revision-isolation) | 2026-12-28 | Default Hardware Target: BBC micro:bit V2 + Maqueen Lite V4.2 (`ROB0148`) with Versioned `BoardProfile` | Accepted | Pre-Phase 0 |
| [ADR-002](#adr-002-python-runtime--upstream-micropython-webassembly--virtual-v2-hal) | 2026-12-28 | Python Execution Engine: Upstream MicroPython WASM (`ports/webassembly`) + Virtual V2 HAL | Accepted (Validated in Phase 1) | Pre-Phase 0 |
| [ADR-003](#adr-003-co-located-simulation-web-worker--sharedarraybuffer-virtual-clock) | 2026-12-28 | Execution & Timing Model: Co-Located Simulation Web Worker + `SharedArrayBuffer` Virtual Clock | Accepted (Validated in Phase 1) | Pre-Phase 0 |
| [ADR-004](#adr-004-pure-micropython-maqueenpy--client-side-hex-export) | 2026-12-28 | Helper Library & Hardware Portability: 100% Pure-MicroPython `maqueen.py` + Client-Side `.hex` Export | Accepted (Complete in Phases 2 & 5) | Pre-Phase 0 |
| [ADR-005](#adr-005-strict-physical-hardware-fidelity-pin-conflicts-dual-audio--nec-ir) | 2026-12-28 | Strict Physical Fidelity by Default (Pin Conflicts, V2 Dual Audio, Raw `P16` NEC IR) | Accepted (Implemented in Phase 2) | Pre-Phase 0 |
| [ADR-006](#adr-006-custom-deterministic-2d-physics-engine--ideal-default-with-realistic-toggle) | 2026-12-28 | Physics Engine & Defaults: Custom Fixed-Timestep (`2 ms`) 2D Engine, Ideal Default + 1-Click Realistic Toggle | Accepted (Implemented in Phase 3) | Pre-Phase 0 |
| [ADR-007](#adr-007-baseline-hardware-parameters-at-launch-deferred-bench-calibration) | 2026-12-28 | Calibration Strategy: Launch with Documented Baseline Constants; Refine Later via Hardware Bench Testing | Accepted | Pre-Phase 0 |
| [ADR-008](#adr-008-frontend-workbench--rendering-technology-stack) | 2026-12-28 | Frontend Stack: TypeScript, React, Vite, CodeMirror 6, HTML5 Canvas 2D, SVG Dashboard, Zustand, IndexedDB | Accepted (Active) | Pre-Phase 0 |
| [ADR-009](#adr-009-living-educational--engineering-documentation-suite) | 2026-12-28 | Maintain 5 Living Companion Docs (End-User Guide, Non-Technical Architecture Guide, Principles, ADRs & Technical Log) | Accepted (Updated 2026-12-29) | Pre-Phase 0 |
| [ADR-010](#adr-010-multi-file-student-projects--custom-library-imports-in-mvp) | 2026-12-28 | Pull Multi-File Student Projects & Custom `.py` Library Imports into Phase 1 (MVP) + Verify Raw `microbit`-Only Programs | Accepted (Implemented in Phase 1–2) | Pre-Phase 0 |
| [ADR-011](#adr-011-micropython-wasm-v127-ffi-loop-instrumentation--virtual-clock-override-patterns) | 2026-12-28 | Phase 1 Empirical Runtime Decisions: `@micropython/micropython-webassembly-pyscript` v1.27.0, Status-Code FFI Boundary, Line-Preserving Loop Instrumentation & `sys.modules` Clock Override | Accepted | Phase 1 |
| [ADR-012](#adr-012-tick-by-tick-waveform-polling-in-virtualgpiobusmeasurepulseus) | 2026-12-29 | Tick-by-Tick (`dt = 2 ms`) Waveform Polling in `VirtualGPIOBus.measurePulseUs` for Live Asynchronous Pulses (NEC IR & Ultrasonic) | Accepted | Phase 2 |
| [ADR-013](#adr-013-live-mid-run-hardware-configuration-sync-via-packed-sab-bitmask) | 2026-12-29 | Live Mid-Run Hardware Config Sync via Packed `SharedArrayBuffer` Bitmask (`MAQUEEN_HW_FLAGS`) + IndexedDB Persistence | Accepted | Phase 2 |
| [ADR-014](#adr-014-per-tab-editor-state-isolation-monotonic-runid-filtering--non-line-buffered-stdout) | 2026-12-29 | Workbench Hardening: Per-Tab CodeMirror State, Monotonic `runId` Event Filtering & Non-Line-Buffered UTF-8 `stdout` | Accepted | Phase 1–2 |
| [ADR-015](#adr-015-wysiwyg-floor-raster-caching-live-sab-physics-toggles--auto-coupled-imu) | 2026-12-29 | Phase 3 Arena Architecture: Shared-Algorithm Offscreen WYSIWYG Floor Cache, Live SAB `Ideal`/`Realistic` & `Live Arena`/`Manual Bench` Toggles & Auto-Coupled Compass (`-1` Sentinel) | Accepted | Phase 3 |
| [ADR-016](#adr-016-lock-free-sharedarraybuffer-world-mutation-ring-for-live-mid-run-arena-editing) | 2026-12-29 | Phase 4 Live Builder: Lock-Free 4 KB `SharedArrayBuffer` SPSC Ring (`WorldMutationBus`) for Sub-2ms Mid-Run Obstacle Dragging & Floor Painting | Accepted | Phase 4 |
| [ADR-017](#adr-017-same-line-statement-hooks-for-single-step-debugging-finally-unwind-budget--offline-v2-hex-export) | 2026-12-30 | Phase 5 Debugger & Export: 3-Tier Same-Line Statement Instrumentation with `finally:` Unwind Budget & Offline `@microbit/microbit-fs` V2 `.hex` Bundling | Accepted | Phase 5 |
| [ADR-018](#adr-018-minimal-2-choice-welcome-splash-learn--menu-tour-101--102--hardware-101-explorer) | 2026-12-31 | v1.1 Onboarding & Learn 101: Minimal 2-Choice Splash, Unified `Learn ▾` Menu, Beginner Tour 101 + Optional Power-Tools Tour 102 & Interactive SVG Board Explorers | Accepted | v1.1 |
| [ADR-019](#adr-019-permanent-book-qr-deep-link-url-contract--non-destructive-draft-auto-backup) | 2026-12-31 | v1.1 Book Companion Contract: Compact QR-Friendly Deep-Links (`?m=9`, `?learn=maqueen`) with Forward-Compatible `mode=` Hook & Non-Destructive Auto-Backup | Accepted | v1.1 |
| [ADR-020](#adr-020-dual-theme-paper-lab--night-lab-css-token-architecture--progressive-disclosure-workbench) | 2026-12-31 | v1.1 Calm Studio UX: Scoped Tailwind v4 `Paper Lab` (Light Default) / `Night Lab` (Dark) Theme System, Collapsed `Edit Arena` & Dynamic-Resize Hardware Drawer | Accepted | v1.1 |
| [ADR-021](#adr-021-challenge-mode-default-3-tier-progressive-hints--per-mission-draft-preservation) | 2027-01-01 | v1.2 Active Learning: Challenge Mode Default on Missions & Deep-Links, 3-Tier Hints, Safe 1-Click Solution Peek & Per-Mission IndexedDB Drafts | Accepted | v1.2 |
| [ADR-022](#adr-022-outcome-based-headless-mission-verification-engine-missionverifier) | 2027-01-01 | v1.2 Live Verification: DOM-Free `MissionVerifier` Evaluating Observable Hardware/Physics/Audio/I2C Outcomes (Verified 17×2 in Vitest) | Accepted | v1.2 |
| [ADR-023](#adr-023-local-first-gamification-3-star-mastery-kind-streaks-2-rest-daysweek--portable-json-backup) | 2027-01-01 | v1.3 Motivation Layer: Pure `ProgressionEngine`, 5 Skill Tracks, 3-Star Mastery, Kind Streaks (2 Rest Days/Week), 10 Badges & Portable `.json` Merge Backup | Accepted | v1.3 |

---

## Detailed Decisions

### ADR-001: Default Hardware Target & Strict Revision Isolation
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** DFRobot sells several Maqueen variants (Lite V4.1, Lite V4.2, Lite V5, Plus V1/V2/V3) with incompatible pinouts and I2C registers (for example, Lite V4.2 uses GPIO `P8`/`P12`/`P13`/`P14` for headlights and line sensors, whereas V5 and Plus move those onto I2C registers). Similarly, BBC micro:bit V1 and V2 differ significantly (V2 adds speaker, microphone, touch logo, and a separate internal I2C bus).
- **Decision:** Target **BBC micro:bit V2 + DFRobot Maqueen Lite V4.2 (`ROB0148`)** as the default hardware profile, while encapsulating all pin mappings, I2C addresses, and optional attachments inside a versioned `BoardProfile` schema.
- **Alternatives Considered:** Hardcoding Maqueen Lite V4.2 pins directly throughout the codebase (rejected because it would make adding V5/Plus or custom expansion peripherals fragile).
- **Trade-offs / Revisit Trigger:** Slightly more upfront schema work in Phase 2, repaid immediately when toggling optional HC-SR04/servos/expansion modules or adding future robot profiles.

---

### ADR-002: Python Runtime — Upstream MicroPython WebAssembly + Virtual V2 HAL
- **Date:** 2026-12-28
- **Status:** Accepted (To be validated empirically in Phase 0, Spike 1)
- **Context:** The initial brief suggested embedding `microbit-foundation/micropython-simulator`. Technical investigation revealed:
  1. `microbit-foundation/micropython-simulator` is the legacy **V1** (Mbed DAL) simulator.
  2. The active **V2** simulator (`microbit-foundation/micropython-microbit-v2-simulator`) embeds via `iframe` + `postMessage`, which does **not** expose external I2C (`0x10`), pins `P8`/`P12`–`P16`, NeoPixel buffers, `machine.time_pulse_us`, or a deterministic virtual clock.
  3. Forking and maintaining its C++/CODAL/Emscripten build chain to inject Maqueen I2C, full GPIO, virtual-time stepping, and line tracing carries high toolchain fragility and blocks fast headless Node.js CI testing.
- **Decision:** Run **official upstream MicroPython WebAssembly (`ports/webassembly`, MIT)** paired with a custom TypeScript + pure-MicroPython **Virtual micro:bit V2 HAL** (porting MIT-licensed built-in `Image` bitmaps and `music` melody tables from `micropython-microbit-v2`).
- **Alternatives Considered:**
  - *Stock V2 simulator `iframe`*: Ruled out — technically unable to bridge Maqueen hardware or lock-step physics.
  - *Forking `micropython-microbit-v2-simulator` in C++/Emscripten*: Kept only as contingency if Spike 1 uncovers an insurmountable blocker in upstream `ports/webassembly`.
  - *Pyodide (CPython WASM)*: Ruled out — 12–20 MB bundle, slow startup, wrong Python dialect (allows CPython features that break on physical micro:bit).
- **Trade-offs / Revisit Trigger:** We take responsibility for faithful micro:bit V2 module implementation (`display`, `music`, `neopixel`, `radio`, etc.) and defer lower-priority V2 extras (`speech` formant synth, raw `AudioFrame`) to later phases. Revisit only if Spike 1 fails to achieve clean loop interruption and virtual-clock stepping.

---

### ADR-003: Co-Located Simulation Web Worker + `SharedArrayBuffer` Virtual Clock
- **Date:** 2026-12-28
- **Status:** Accepted (To be validated in Phase 0, Spike 1)
- **Context:** MicroPython programs execute synchronous blocking calls (`sleep(500)`, `pin13.read_digital()`, `machine.time_pulse_us(pin2, 1)`) and frequent infinite loops (`while True:`). If Python and Physics run in separate threads communicating via asynchronous messages, sensor reads stall or desynchronize from robot motion.
- **Decision:** Run the **MicroPython WASM VM, Virtual Hardware Bus, Deterministic Virtual Clock (`dt = 2 ms`), and Physics/Sensor Engine together inside a single Simulation Web Worker**. Use a small `SharedArrayBuffer` (`Atomics.wait`) for zero-latency Pause/Resume/Stop/Speed/Button/Sensor inputs from the React UI thread, while sending 60 Hz throttled state snapshots back to the UI via `postMessage`.
- **Alternatives Considered:**
  - *Main-thread Asyncify*: Risks UI jank and prevents clean `Atomics.wait` pausing.
  - *Separate Python Worker + Physics Worker*: Adds async race conditions on every sensor read and breaks determinism.
- **Trade-offs / Revisit Trigger:** `SharedArrayBuffer` requires Cross-Origin Isolation headers (`COOP: same-origin`, `COEP: require-corp`). Easy in Vite and modern static hosts; we will keep a documented fallback path (`coi-serviceworker` / non-SAB polling) if deployed on header-restricted static hosting.

---

### ADR-004: Pure-MicroPython `maqueen.py` + Client-Side `.hex` Export
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Students need easy robotics functions (`motor_run`, `read_line_sensor`, `read_ultrasonic_distance`, etc.) AND the ability to eventually run their code on a physical Maqueen Lite + micro:bit V2 without rewriting it.
- **Decision:** Write `maqueen.py` as a **100% pure, standard MicroPython module** using only `microbit`, `neopixel`, `music`, `machine`, and `utime`. Mount it automatically in the simulator's virtual filesystem, and include client-side `.py` bundle and universal `.hex` export (`@microbit/microbit-fs` + `@microbit/microbit-universal-hex`, MIT) so students can flash `main.py` + `maqueen.py` directly onto a real micro:bit V2.
- **Alternatives Considered:** Implementing `maqueen` as a simulator-only JS bridge (rejected — breaks portability to real hardware and creates a divergence between helper mode and raw pin/I2C mode).
- **Trade-offs / Revisit Trigger:** None — strictly better architecture and educational value.

---

### ADR-005: Strict Physical Hardware Fidelity (Pin Conflicts, Dual Audio & NEC IR)
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Several physical Maqueen Lite 4.2 + micro:bit V2 behaviors surprise beginners on real hardware:
  - `P0` connects to the onboard passive buzzer via a physical slide switch, sharing `P0` with Gravity expansion port `P0`.
  - HC-SR04 Ultrasonic uses `P1` (TRIG) and `P2` (ECHO), sharing those pins with Gravity expansion ports `P1`/`P2`.
  - micro:bit V2 `music` outputs to **both** the onboard V2 speaker and `P0` unless `speaker.off()` or `pin=None` is set.
  - micro:bit V2 MicroPython has **no** built-in IR decoder and **no** `Pin.irq()`, so NEC IR on `P16` must be read via pulse timing (`machine.time_pulse_us`).
- **Decision:** Enforce strict physical fidelity by default: model the virtual `P0` buzzer switch, enforce `P1`/`P2` mutual exclusivity (with clear diagnostics), synthesize V2 speaker and Maqueen buzzer as distinct dual-routed audio outputs, and generate genuine active-low NEC pulse waveforms on `P16` decoded in pure MicroPython.
- **Alternatives Considered:** Simplified/relaxed pin model and fake simulator-only IR event callbacks (rejected — teaches wrong mental models and breaks portability to real hardware).
- **Trade-offs / Revisit Trigger:** Slightly steeper initial learning curve when a student hits a conflict, mitigated by clear, friendly diagnostic explanations in the UI explaining *why* the conflict exists on the real board.

---

### ADR-006: Custom Deterministic 2D Physics Engine + Ideal Default with Realistic Toggle
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** We need predictable, repeatable differential-drive movement, line-sensor sampling, ultrasonic raycasting, and collision handling that runs deterministically in both the Web Worker and Node.js CI tests.
- **Decision:** Build a clean, custom fixed-timestep (`dt = 2 ms`) 2D differential-drive physics & collision engine (~500 LOC) coupled to micro:bit V2 IMU outputs (heading → `compass`, acceleration & wall impacts → `accelerometer`). Default to **Ideal Mode** (zero PWM deadzone, zero left/right motor drift, instant response) for beginner clarity, with a **1-click toggle to Realistic Maqueen Mode** (configurable PWM breakaway deadzone, motor inertia lag, battery voltage sag, and slight L/R motor asymmetry).
- **Alternatives Considered:**
  - *Matter.js / Box2D*: Overkill for a single 160g differential-drive chassis, harder to guarantee cross-platform bit-for-bit determinism, and fights direct kinematic wheel control.
  - *Defaulting to Realistic Mode*: Can confuse first-time learners when `motor_run(LEFT, FWD, 25)` doesn't move at all or a "straight" line drifts before they understand why.
- **Trade-offs / Revisit Trigger:** Custom engine covers static walls/obstacles cleanly; if future v2.0 adds multi-body pushing/stacking for Mechanic Kit forklifts, we can extend the collision solver cleanly within `src/sim/physics/`.

---

### ADR-007: Baseline Hardware Parameters at Launch, Deferred Bench Calibration
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Several physical Maqueen Lite 4.2 constants are documented (`43 mm` wheel OD, `133 RPM` N20 1:150 motors, `81–87 × 85 mm` chassis), while finer measurements (exact tire center-to-center track width, exact line-sensor offsets from axle, `P15` RGB LED corner order, real PWM deadzone, and `0x32`/`0x33` firmware bytes) vary slightly by batch and need bench verification on a physical unit.
- **Decision:** Launch with clearly documented, realistic baseline parameters stored in a typed JSON `CalibrationProfile` (editable in the UI), and defer physical bench calibration (Spike 4) until we are ready to test side-by-side on real hardware.
- **Alternatives Considered:** Blocking Phase 1 development until physical measurements are taken (rejected — unnecessary delay when parameters are fully data-driven).
- **Trade-offs / Revisit Trigger:** Revisit once the provided `bench_calibrate.py` script is run on a physical ROB0148; updating the JSON profile requires zero engine rewrites.

---

### ADR-008: Frontend Workbench & Rendering Technology Stack
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The app must be lightweight, locally runnable in a browser with zero backend, responsive during live simulations, and maintainable.
- **Decision:**
  - **Core App:** TypeScript (strict) + React 19 + Vite 6 + Tailwind CSS v4 + `react-resizable-panels`.
  - **Code Editor:** **CodeMirror 6** (~10× lighter than Monaco, zero worker bundling headaches, easy live-line highlighting, same editor chosen by Micro:bit Python Editor V3).
  - **2D Arena Viewport:** **Native HTML5 Canvas 2D** with an offscreen pixel reflectance map that doubles as the exact source of truth for the IR line sensors.
  - **Hardware Dashboard:** **Interactive Inline SVG** for crisp micro:bit V2 + Maqueen Lite 4.2 visuals at any zoom level.
  - **State & Storage:** **Zustand** (fast non-re-rendering telemetry subscriptions) + **IndexedDB** (stores projects + painted floor bitmaps without hitting `localStorage`'s 5 MB cap).
  - **Audio:** Native **Web Audio API** (zero dependencies).
  - **Testing:** **Vitest** (unit + headless WASM mission integration) + **Playwright** (browser E2E).
- **Alternatives Considered:** Monaco Editor (too heavy), PixiJS/Konva (unnecessary dependency for 2D top-down robotics), Redux (too much boilerplate), `localStorage` only (too small for custom floor tracks).
- **Trade-offs / Revisit Trigger:** Renderer consumes only `SimulationSnapshot`, so adding an optional Three.js 3D viewport in v2.0 remains cleanly decoupled.

---

### ADR-009: Living Educational & Engineering Documentation Suite
- **Date:** 2026-12-28 *(Updated 2026-12-29)*
- **Status:** Accepted
- **Context:** The project owner is a hands-on builder (experienced with AI-assisted building, not a career software engineer) who wants a clear non-technical reference guide alongside a dedicated technical progress journal and decision record. After Phase 2, keeping the detailed technical build & bug-fix log inside the simplified architecture guide made the guide too technical for casual/non-technical reading.
- **Decision:** Maintain **five** dedicated living Markdown documents inside `docs/` and update them at every phase milestone:
  1. `docs/USER_GUIDE.md` *(WIP)* — End-user screen tour, hands-on quick-start trials, and programming reference for students/educators.
  2. `docs/ARCHITECTURE_AND_PLAN_GUIDE.md` — Friendly, non-technical go-to overview of how the simulator works and the key features built in each phase.
  3. `docs/DESIGN_PRINCIPLES.md` — Core engineering & product rules.
  4. `docs/DECISION_LOG.md` — Chronological ADR log with rationale and alternatives.
  5. `docs/BUILD_PROGRESS_AND_LEARNING_LOG.md` — Technical milestone scorecard, test counts, bug audits, and engineering lessons learned.
- **Trade-offs / Revisit Trigger:** Small documentation maintenance effort at each milestone, keeping non-technical readability crisp without losing technical audit history.

---

### ADR-010: Multi-File Student Projects & Custom Library Imports in MVP
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Two key learning workflows were flagged during plan review:
  1. Students will frequently write **raw `microbit`-only MicroPython programs** that talk directly to Maqueen hardware (e.g., `from microbit import *; i2c.init(); i2c.write(0x10, bytearray([0, 0, 50]))` inside `try ... finally` blocks) without importing `maqueen.py` at all.
  2. As their skills grow, students will write **their own reusable Python helper libraries** (e.g., `my_motors.py`, `line_utils.py`) and import them into `main.py`. Originally, multi-file projects had been deferred to v2.0+.
- **Decision:**
  1. **Promote Multi-File Student Projects into Phase 1 (MVP):** Every saved project supports `main.py` plus any number of user-created or imported `.py` modules (via clean file tabs in the CodeMirror 6 workspace). On Run, all project `.py` files are mounted directly into the MicroPython Virtual Filesystem (`/`) so standard `import my_lib` / `from my_lib import fn` works natively, tracebacks and hardware-event logs track `(filename, lineno)`, and `.hex` export packs all project `.py` files onto the micro:bit filesystem. If a student creates their own `maqueen.py`, it cleanly overrides the built-in one (with a subtle UI badge).
  2. **First-Class Raw `microbit` Verification:** Add dedicated automated tests covering `maqueen`-free direct I2C/GPIO programs — specifically verifying zero-arg `i2c.init()`, `try ... finally` motor-stop cleanup on Stop/Exception, and low PWM behavior across Ideal vs. Realistic modes.
- **Alternatives Considered:** Keeping multi-file projects deferred to v2.0+ (rejected — unnecessary since MicroPython's VFS already mounts multiple files cleanly, and custom module authoring is a core Python learning milestone).
- **Trade-offs / Revisit Trigger:** Adds a small file-tab strip and multi-file IndexedDB schema in Phase 1 (~0.5 day extra effort) in exchange for a much more realistic Python development workflow from Day 1.

---

### ADR-011: MicroPython WASM v1.27 FFI, Loop Instrumentation & Virtual Clock Override Patterns
- **Date:** 2026-12-28
- **Status:** Accepted (Validated by 17 Vitest tests + live browser QA)
- **Context:** During Phase 1 implementation and empirical probing of `@micropython/micropython-webassembly-pyscript` (`v1.27.0`, MIT, 194 KB gzipped WASM), we discovered four concrete runtime behaviors that shape our execution engine:
  1. `sys.settrace` is compiled out (`hasattr(sys, 'settrace') == False`) in the prebuilt WASM binary.
  2. Throwing a JavaScript `Error` from a `registerJsModule` callback unwinds out of WASM instead of raising a catchable Python exception.
  3. MicroPython's built-in C `time` / `utime` modules take precedence over `/utime.py` on `sys.path`, which would cause `utime.ticks_ms()` to return non-deterministic wall-clock time unless explicitly overridden.
  4. `mp.runPython()` in multi-statement (`exec`) mode returns `null` rather than the final expression value.
- **Decision:**
  1. **Zero-Line-Shift Loop Instrumentation (`instrumentPythonSource`):** Wrap `while <cond>:` and `for <target> in <iter>:` headers on the exact same physical line with `__sim_tick(file, line)` / `__sim_iter(file, line, iter)`, with automatic `compile()` fallback to raw source if an unusual construct fails. This delivers instant Pause/Stop on bare `while True: pass` loops while preserving exact line numbers in tracebacks — without maintaining a custom C/Emscripten build!
  2. **Status-Code FFI Contract:** JS `_sim_hal` callbacks **never** throw JS errors; they return integer status codes / encoded strings (e.g., `-19` for `ENODEV`, `1` for stop requested), and the Python HAL raises authentic `OSError`, `ValueError`, or `SimStopError(BaseException)` so `try ... finally` blocks execute faithfully.
  3. **`sys.modules` Virtual-Clock Binding:** Mount `_sim_utime.py` and `_sim_machine.py` and explicitly bind `sys.modules['utime'] = sys.modules['time'] = _sim_utime` and `sys.modules['machine'] = _sim_machine` at startup for bit-for-bit determinism.
  4. **Explicit Outcome & Traceback Capture:** Capture full Python tracebacks via `io.StringIO()` + `sys.print_exception()` and pass execution outcome back via `_sim_hal.set_run_outcome(...)`.
- **Alternatives Considered:** Compiling a custom Emscripten build of MicroPython with `MICROPY_PY_SYS_SETTRACE=1` (rejected for now — unnecessary given how fast, clean, and zero-maintenance the prebuilt `v1.27.0` package + line-preserving loop instrumentor proved to be).
- **Trade-offs / Revisit Trigger:** Revisit custom WASM compilation only if Phase 5 Single-Step requires finer-than-loop line stepping and AST statement hooks prove insufficient.

---

### ADR-012: Tick-by-Tick Waveform Polling in `VirtualGPIOBus.measurePulseUs`
- **Date:** 2026-12-29
- **Status:** Accepted (Validated by mid-wait Vitest regression test + live browser QA)
- **Context:** During Phase 2 live browser verification of `"4. NEC IR Remote Control (P16)"`, clicking a key on the Virtual 21-Key NEC IR Remote while Python was blocked inside `maqueen.read_ir(timeout_ms=250)` (`machine.time_pulse_us(pin16, 0, 250000)`) failed to decode. Root cause: `measurePulseUs` checked `this.waveforms` only once before sleeping 100 ms, so any asynchronous waveform scheduled mid-wait by `maqueen.tick()` expired before `measurePulseUs` checked again.
- **Decision:** Advance `VirtualClock` in single fixed `dtUs` (`2 ms`) ticks inside `measurePulseUs` whenever no pulse is currently scheduled, re-checking `this.waveforms` after every tick until a matching pulse arrives or `deadlineUs` expires.
- **Alternatives Considered:** Shortening `read_ir` timeout to 5 ms (rejected — fails on real micro:bit and creates busy-spin CPU waste).
- **Trade-offs / Revisit Trigger:** Zero measurable overhead (still executes 2 ms fixed physics ticks identically to `sleep()`) and guarantees any asynchronous external pulse (IR remote, ultrasonic echo, future external trigger) is caught within ≤2 ms.

---

### ADR-013: Live Mid-Run Hardware Configuration Sync via Packed SAB Bitmask
- **Date:** 2026-12-29
- **Status:** Accepted (Validated by Vitest + live mid-run browser QA)
- **Context:** During our Phase 2 audit, we found that toggling hardware switches (`P0` Buzzer slide switch, HC-SR04 Ultrasonic attach/detach, Servos `S1`/`S2`, Gravity `P0`–`P2`, External I2C `0x48`) while a Python program was actively running had no effect until the program stopped. Because MicroPython runs synchronously inside the Simulation Worker (`mp.runPython()`), `postMessage({ type: 'set_hardware_config' })` queued in the Worker's event loop until execution exited.
- **Decision:** Pack the complete `HardwareConfig` into a single 32-bit atomic bitmask slot (`SAB_SLOTS.MAQUEEN_HW_FLAGS`) via `packHardwareConfigFlags` / `unpackHardwareConfigFlags`, polled on every `2 ms` tick in `MaqueenPeripherals.tick()`, and persist `hardwareConfig` in IndexedDB alongside the workspace.
- **Alternatives Considered:** Requiring users to Stop and re-Run after flipping a hardware switch (rejected — breaks realistic experimentation like flipping the physical `P0` buzzer switch or unplugging a sensor mid-run).
- **Trade-offs / Revisit Trigger:** Uses 1 `Int32` slot in our existing `SharedArrayBuffer` with zero allocation overhead and <2 ms live response. Revisit bit layout only if future board profiles require more than 32 config bits (easily expanded to a second `Int32` slot).

---

### ADR-014: Per-Tab Editor State Isolation, Monotonic `runId` Filtering & Non-Line-Buffered `stdout`
- **Date:** 2026-12-29
- **Status:** Accepted (Validated by Phase 1–2 audits & Vitest suite)
- **Context:** Phase 1 & Phase 2 usability and edge-case audits revealed three subtle workbench hazards:
  1. Dispatching document replacements into a single CodeMirror `EditorState` on tab switch merged Undo/Redo histories across files (pressing Undo in `my_effects.py` could revert into `main.py`).
  2. Rapidly stopping and restarting programs could allow in-flight console/audio/status events from the previous run to leak into the new run.
  3. Emscripten's default `linebuffer: true` buffered `print(..., end="")` or `uart.write(...)` without a trailing newline, losing output on exit.
- **Decision:**
  1. Cache an independent CodeMirror `EditorState` per filename in `PythonEditor.tsx` (preserving per-file cursor & Undo/Redo stacks).
  2. Tag every run with a monotonically increasing `runId` echoed on Worker events so stale messages from superseded runs are dropped cleanly.
  3. Run MicroPython WASM with `linebuffer: false` and a UTF-8 byte-stream accumulator that emits on `\n` and flushes partial buffers on `sleep()` and run completion.
- **Alternatives Considered:** Keeping a single editor state or disabling `print(..., end="")` flushing (rejected — poor student editing & debugging experience).
- **Trade-offs / Revisit Trigger:** Minimal memory overhead (one `EditorState` per open tab) and eliminates an entire class of frustrating multi-file and restart glitches.

---

### ADR-015: WYSIWYG Floor Raster Caching, Live SAB Physics Toggles & Auto-Coupled IMU
- **Date:** 2026-12-29
- **Status:** Accepted (Validated by 43 Vitest tests + live browser QA)
- **Context:** Implementing Phase 3's 2D Arena raised three architectural questions:
  1. Sending the `600×400` (`240 KB`) floor reflectance `Uint8Array` inside every `SimulationSnapshot` at 25–60 Hz would waste Worker serialization bandwidth, yet the rendered Canvas floor MUST match the `P13`/`P14` sensor pixels 1-for-1 (WYSIWYG).
  2. Toggling **`Ideal` ↔ `Realistic`** physics or **`Live Arena` ↔ `Manual Bench`** sensors must take effect immediately while a student's MicroPython loop is running.
  3. Coupling `compass.heading()` to the physical Arena heading must work automatically out of the box without breaking manual compass slider overrides or headless micro:bit V2 unit tests.
- **Decision:**
  1. **Shared-Algorithm Offscreen Floor Cache:** Snapshots carry only compact vector `floorStrokes` metadata (`< 1 KB`). `ArenaViewport.tsx` instantiates the exact same headless `WorldScene` rasterizer on the main thread *only when `sceneId` or `floorStrokes` changes*, caching the result on an offscreen `<canvas>` for instant zero-cost blits and guaranteed pixel-exact WYSIWYG.
  2. **Live SAB Slots for Physics, Sensor Source & Start Pose + Paused Poll:** Added `SAB_SLOTS.PHYSICS_MODE`, `SAB_SLOTS.SENSOR_SOURCE_MODE`, and `SAB_SLOTS.RESET_POSE_SEQ`, polled every `2 ms` tick in `SimulationEngine.stepPhysicsAndSensors()` AND inside `VirtualClock.onPausedPoll` while paused, enabling <2 ms live mid-run and paused switching without waiting for Python to exit.
  3. **Auto-Coupled Compass Sentinel (`-1`) & True Ground Speed Telemetry:** `SAB_SLOTS.COMPASS_HEADING` defaults to `-1` ("Auto: follow physical Arena robot heading"). Dragging the V2 Compass slider (or setting `0..359` in headless tests) overrides it cleanly, with a 1-click **`Auto`** button in `V2 Sensors` to return to Arena tracking. Wall/obstacle collisions with shock `≥ 600 mg` also inject a 300 ms micro:bit V2 `'shake'` gesture and accelerometer impulse, while telemetry reports true post-collision ground speed (`0.0 cm/s` when blocked nose-first).
- **Alternatives Considered:** Streaming `Uint8Array` bitmaps on every snapshot (rejected — unnecessary GC/copy overhead) or locking `Ideal`/`Realistic` / `Start Pose` until Stop (rejected — worse interactive experimentation).
- **Trade-offs / Revisit Trigger:** `WorldScene.floorRevision` is now included in `ArenaSnapshot` so Phase 4 freehand floor painting invalidates the offscreen floor cache cleanly on every stroke.

---

### ADR-016: Lock-Free `SharedArrayBuffer` World Mutation Ring for Live Mid-Run Arena Editing
- **Date:** 2026-12-29
- **Status:** Accepted (Validated by `environmentBuilder.test.ts` + live browser QA)
- **Context:** Phase 4 requires moving obstacles, placing new blocks/pillars, and painting black/white floor tape **while a student's MicroPython program is actively running**. Because MicroPython WASM executes synchronously inside the Simulation Worker (`mp.runPython()`), standard `worker.postMessage()` calls queue until the script terminates.
- **Decision:** Allocate a second small (`4 KB`) lock-free Single-Producer / Single-Consumer `SharedArrayBuffer` ring buffer (`WorldMutationBus`: 128 slots × 8 `Float32` fields + atomic `writeSeq`/`readSeq`). While Running or Paused, `WorkerController.pushWorldMutation()` enqueues compact numeric ops (`DRAW_CAPSULE`, `UPDATE_OBSTACLE`, `ADD_OBSTACLE`, `DELETE_OBSTACLE`, `SET_START_POSE`, `CLEAR_FLOOR`) directly into the ring; `SimulationEngine.syncLiveControlSlots()` drains the ring on every `2 ms` tick and re-samples `P13`/`P14` and HC-SR04 immediately. When Idle (or in non-SAB fallback), edits fall back cleanly to `postMessage({ type: 'mutate_world' })`.
- **Alternatives Considered:** Stopping the Python program on every obstacle drag (rejected — breaks live experimentation with reactive obstacle avoidance and line following) or resending full `WorldSceneDefinition` JSON over SAB (rejected — fixed numeric ops cover 100% of interactive mutations in 32 bytes each with zero GC allocations).
- **Trade-offs / Revisit Trigger:** Main thread keeps a mirrored `arenaScene` for 30-step Undo and IndexedDB Save/Export; Undo/Reset cleanly sync via `set_arena`. Easily extensible with additional opcodes if future phases add rotatable/movable dynamic objects.

---

### ADR-017: Same-Line Statement Hooks for Single-Step Debugging, `finally:` Unwind Budget & Offline V2 `.hex` Export
- **Date:** 2026-12-30
- **Status:** Accepted (Validated by 53 Vitest tests + live browser QA)
- **Context:** Phase 5 required line-by-line Single-Step debugging (without maintaining a custom Emscripten MicroPython build for `sys.settrace`) AND offline client-side `.hex` export for physical BBC micro:bit V2 hardware. During testing, adding statement-level `__sim_line()` hooks revealed a subtle hazard: after `STOP_REQUESTED` raised `SimStopError`, the next `__sim_line()` inside a `finally:` block saw `STOP_REQUESTED` still set and aborted `finally:` cleanup (`maqueen.motor_stop()`).
- **Decision:**
  1. **3-Tier Compile-Safe Line Instrumentation:** Inject same-line `__sim_line(file, lineno); ` on simple statements and `__sim_line(file, lineno) and (...)` on `if`/`elif` headers (`enableLineHooks: true`), with automatic Python `compile()` fallback to loop-only hooks and then raw source — preserving exact physical line numbers for tracebacks and enabling single-stepping via `SAB_SLOTS.RUN_STATE = STEP_ONCE` + `VirtualClock.pauseOnNextLine`.
  2. **`finally:` Cleanup Unwind Budget (`stopUnwinding`):** Once `VirtualClock` triggers a stop (`SimStopError`), it enters `stopUnwinding = true` with a bounded 500-statement cleanup budget so `finally:` motor-stop and logging blocks execute cleanly while still preventing infinite loops inside `finally:`.
  3. **Offline V2 `.hex` Export (`@microbit/microbit-fs` + bundled MIT `micropython-microbit-v2.1.2.hex`):** Serve the official 1.21 MB MIT V2 firmware from `public/firmware/micropython-microbit-v2.hex` and pack `main.py`, custom `.py` modules, and (automatically when imported and not overridden) pure-MicroPython `maqueen.py` completely offline in the browser.
- **Alternatives Considered:** Fetching firmware `.hex` from GitHub at export time (rejected — breaks offline/local-first Principle #10 and risks CORS failures) or building custom MicroPython WASM with `sys.settrace` (rejected — unnecessary build complexity given our clean 3-tier fallback instrumentor).
- **Trade-offs / Revisit Trigger:** Adds 1.21 MB static firmware asset under `public/firmware/` (loaded lazily only when the user clicks `.hex`, zero impact on initial page load).

---

### ADR-018: Minimal 2-Choice Welcome Splash, `Learn ▾` Menu, Tour 101 & 102 & Hardware 101 Explorer
- **Date:** 2026-12-31
- **Status:** Accepted (Validated by `learn101Snippets.test.ts` + live browser QA)
- **Context:** Landing directly in a dense 3-pane engineering workbench can overwhelm first-time learners, yet an overly wordy welcome screen creates its own clutter. Returning users also need an obvious, always-available way to re-trigger Hardware 101, Welcome, or guided tours — and deep tab-level walkthroughs should remain optional rather than lengthening initial onboarding.
- **Decision:** Build a calm, zero-external-dependency onboarding suite unified under one top-bar **`Learn ▾`** menu:
  1. `WelcomeModal` trimmed to 2 unmistakable choices (**Interactive Hardware & MicroPython 101 Explorer** vs. **Skip 101 → 6-Step Guided Tour**, plus a quiet *Go straight to coding* link).
  2. `SpotlightTour` powering both **Tour 101** (6 beginner steps) and user-triggered **Workbench 102: Power Tools Tour** (5 deep-dive steps covering multi-file/Single-Step, Charts/Pins/I2C/Events, `Edit Arena` Builder, `IR & Config`/`V2 Sensors`, and `.hex` export).
  3. `Learn101Modal` providing interactive clickable SVG diagrams for BBC micro:bit V2 (6 hotspots) and Maqueen Lite 4.2 (8 hotspots) with runnable **"Try in Simulator"** snippets plus a 4-card MicroPython Quick Reference.
- **Alternatives Considered:** Adding third-party tour libraries (rejected — unnecessary dependency) or merging Tour 102 into Tour 101 (rejected — keeps first-time tour under 60 seconds).
- **Trade-offs / Revisit Trigger:** Every Learn 101 snippet and both tour step arrays are verified in CI by `tests/integration/learn101Snippets.test.ts`.

---

### ADR-019: Permanent Book QR Deep-Link URL Contract & Non-Destructive Draft Auto-Backup
- **Date:** 2026-12-31
- **Status:** Accepted (Validated by `urlDeepLink.test.ts` + live browser QA)
- **Context:** Companion book chapters will link readers straight into specific missions, courses, physics modes, or Hardware 101 tabs via printed QR codes. Printed QR codes benefit from short URLs (lower density, faster scanning), must remain stable across future releases (including v1.2 Challenge Mode), and must never silently destroy a student's own unsaved code when opened.
- **Decision:** Implement a pure, unit-tested parser/builder (`src/utils/urlDeepLink.ts`) supporting compact numeric mission shorthands (`?m=9`), canonical slugs (`?mission=black-line-follower`), arena (`?a=`), physics (`?physics=`), Learn 101 (`?learn=`), tour (`?tour=1`), autorun (`?autorun=1`), and a forward-compatible `?mode=challenge|solution` hook for v1.2. Deep-links execute before IndexedDB workspace hydration so they take precedence cleanly, while `isCustomWorkspaceFiles()` inspects any displaced custom student code and automatically snapshots it into `Project → Saved → Auto-Backup: Previous Draft`.
- **Alternatives Considered:** Hash-based routing (`#/mission/9`) (rejected — query params work seamlessly across both GitHub Pages subpaths and future root custom domains on Cloudflare Pages) or overwriting local workspace directly (rejected — risks frustrating students who lose code after scanning a book QR code).
- **Trade-offs / Revisit Trigger:** Mission numbers `1..17` and canonical slugs in `starterProjects.ts` are now treated as permanent external contract identifiers; future reorganizations should preserve aliases rather than breaking existing numbers/slugs.

---

### ADR-020: Dual-Theme (`Paper Lab` / `Night Lab`) CSS Token Architecture & Progressive-Disclosure Workbench
- **Date:** 2026-12-31
- **Status:** Accepted (Validated across Light & Dark browser QA at `1440×900` and `1280×800`)
- **Context:** Dark-only IDE styling with 15 top-bar buttons and permanently visible Arena Builder controls felt visually overwhelming to learners and educators who prefer a warm, book-like light studio environment.
- **Decision:**
  1. **Scoped Dual-Theme System (`src/index.css`, `index.html`, `PythonEditor.tsx`, `ArenaViewport.tsx`):** Default to **`Paper Lab` (Light)** via strictly scoped `:root[data-theme="light"]` Tailwind v4 CSS custom properties (warm linen `#f3f1eb`, porcelain `#fcfbf8`, deep slate-ink `#141c27`, studio cobalt `#2563eb`, calm emerald `#0f8a5f`, warm terracotta-amber `#d96b27`) + flash-free inline `<head>` script + CodeMirror `Compartment` light/dark syntax switching + themed 2D Arena stage, while keeping physical SVG PCBs authentic matte-black hardware. Toggling to **`Night Lab` (Dark)** restores Tailwind's dark palette cleanly across 100% of panels.
  2. **Progressive Disclosure, Smart Dynamic-Resize Hardware Push-Drawer & Hover Tooltips (`App.tsx`, `ArenaViewport.tsx`, `ConsoleAndLogsPanel.tsx`, `Tooltip.tsx`):** Consolidate top bar to calm controls (`Missions`, `Learn ▾`, `Project ▾`, Hardware toggle, Theme toggle, Mute), hide Arena Builder behind **`Edit Arena`** by default, default to a spacious **2-pane Code + Arena layout** where the Hardware Dashboard glides in smoothly as a side-by-side push-drawer (`w-0` ↔ `356px`, dynamically resizing Code & Arena via `ResizeObserver` so nothing is ever covered; peeks ~2.6 s once on first visit with hover-cancels-tuck, then tucks into a slim right-edge `◀ Hardware` tab with live LED/motor/audio dots), auto-open the drawer for board-interactive missions (`1`, `4`, `12` → `IR & Config`, `16`) and micro:bit 101 snippets, and wrap buttons in viewport-clamped `<Tooltip>` descriptions.
- **Alternatives Considered:** Maintaining duplicated `dark:` utility classes on hundreds of elements (rejected — prone to drift and missed panels) or bare `:root` light overrides (rejected — caught during QA because bare `:root` bled into `[data-theme="dark"]`).
- **Trade-offs / Revisit Trigger:** Solid colored buttons use `.btn-on-solid:not(:disabled)` strictly in active states so light-mode inactive/disabled labels remain high-contrast. Dedicated student Wiki links remain parked for v1.4+.

---

### ADR-021: Challenge Mode Default, 3-Tier Progressive Hints & Per-Mission Draft Preservation
- **Date:** 2027-01-01
- **Status:** Accepted (Validated by `missionVerifier.test.ts` + live browser QA)
- **Context:** Handing students complete working code on every mission encourages passive clicking rather than writing Python, yet locking out reference solutions frustrates learners, parents, and teachers. Moreover, initial landing on a brand-new visit should remain immediately runnable so clicking `Run` works on second #1.
- **Decision:** Keep the fresh initial landing screen on a runnable starter project, while defaulting **all 17 Guided Missions** (from `MissionsModal` and `?m=...` QR links) to **Challenge Mode** (`challengeFiles` with `# TODO:` prompts + 3 progressive hints: *Concept → MicroPython API → Structure*). Persist student Challenge edits per mission in IndexedDB (`missionDrafts`), and allow switching to **`Solution`** anytime with a gentle inline confirmation — restoring the student's exact Challenge code untouched when switching back. Support explicit `?m=9&mode=solution` QR links for walkthrough/answer-key pages.
- **Alternatives Considered:** Locking Solution until Hint 1 is revealed (rejected — unnecessary friction for teachers/parents) or overwriting editor code when toggling Solution (rejected — destroys student effort).
- **Trade-offs / Revisit Trigger:** Completion records store `{ bestMode, fewestHints, passedRealistic, completedAt }`, cleanly ready for v1.3's 3-Star Mastery & Streaks without schema changes.

---

### ADR-022: Outcome-Based Headless Mission Verification Engine (`MissionVerifier`)
- **Date:** 2027-01-01
- **Status:** Accepted (Validated by `challengeModeVerification.test.ts` — 17/17 Solutions pass, 17/17 Scaffolds do not falsely pass)
- **Context:** Checking student solutions via regex or AST comparison against reference code breaks whenever a student writes valid alternative MicroPython (e.g., raw `i2c.write(0x10, ...)` instead of `maqueen.motor_run(...)`, or different loop styles). Rapid audio/I2C pulses between UI animation frames can also be missed if verification only inspects instantaneous snapshot fields.
- **Decision:** Build `src/sim/missions/MissionVerifier.ts` as a pure, DOM-free incremental accumulator (`MissionRunAccumulator`) fed by `SimulationSnapshot`, `recentI2C`, `recentEvents`, `telemetry`, `ConsoleEntry[]`, and `AudioCommand` (`ingestMissionAudioCommand`). Goals strictly assert observable physical/electrical behavior (motor direction, displacement, heading rotation, line polarity transitions, ultrasonic braking distance, collision-free driving, I2C register writes, LED/RGB/buzzer/servo states, and multi-file source execution).
- **Alternatives Considered:** AST/regex code grading (rejected — violates Principle #1 "One Hardware Truth") or running a separate grading Worker (rejected — evaluating incrementally in the store/headless engine adds near-zero overhead and gives real-time live checkmarks!).
- **Trade-offs / Revisit Trigger:** Interactive missions (`1` Buttons & `12` IR Remote) naturally require user clicks during the run; headless CI verifies them via `SAB_SLOTS.BUTTON_A_PRESSES` and `SAB_SLOTS.MAQUEEN_IR_SEQ`.

---

### ADR-023: Local-First Gamification, 3-Star Mastery, Kind Streaks (2 Rest Days/Week) & Portable JSON Backup
- **Date:** 2027-01-01
- **Status:** Accepted (Validated by `progressionEngine.test.ts` + live Light/Dark browser QA)
- **Context:** Learners returning over weeks benefit from visible mastery and habit tracking, yet punitive daily streaks break over normal school weekends/exams, and cloud login walls violate our local-first Principle #10.
- **Decision:** Implement a pure, DOM-free `src/sim/progression/ProgressionEngine.ts` persisted to IndexedDB (`maqueen_sim_progression_v1`):
  1. **5 Skill Tracks & 3-Star Mastery (`51 ★` max):** `1★` Solution Mode, `2★` Challenge Mode with hints, `3★` Challenge Mode with 0 hints (*Solo Master*), plus a Realistic Physics Shield (`passedRealistic`).
  2. **Kind Daily Streak + Weekly Builder Streak:** Running any MicroPython program (`run()` or fresh `stepOnce()`) logs today's local DST-safe `YYYY-MM-DD` date key. Daily streaks allow **2 automatic rest days per Mon–Sun calendar week** (and up to 2 consecutive rest days) without breaking momentum, while never inflating active-day counts; a parallel Weekly Builder Streak supports weekend/club builders alongside a 12-week coding heatmap.
  3. **10 Milestone Badges, Builder Rank XP & Portable `.json` Export/Merge:** Silent startup hydration seeds `knownEarnedBadgeIds` to prevent false toasts on reload; newly earned badges trigger a calm bottom-right toast and Console `[Badge]` log (using dedicated negative `systemConsoleIdSeq` IDs so system logs never collide with Worker stdout IDs). Learners can export `maqueen-progress.json` and non-destructively merge it on another device (always preserving higher stars, Challenge over Solution, and unioned active days).
- **Alternatives Considered:** Strict 0-grace daily streaks (rejected — causes punitive anxiety for students on weekends) or cloud-synced user profiles (rejected — adds privacy, account, and server overhead unnecessary for a local-first open-source tool).
- **Trade-offs / Revisit Trigger:** Local browser storage can be cleared if a student wipes browser data, mitigated directly by the 1-click `.json` Export & non-destructive Import/Merge backup inside `Progress → Badges & Backup`.

---

## Template for Future Decisions

```markdown
### ADR-0XX: Short Descriptive Title
- **Date:** YYYY-MM-DD
- **Status:** Proposed | Accepted | Superseded by ADR-0YY
- **Context:** What problem or discovery came up?
- **Decision:** What did we decide to do?
- **Alternatives Considered:** What else did we look at, and why didn't we pick it?
- **Trade-offs / Revisit Trigger:** What downsides are we accepting, and when should we reconsider?
```
