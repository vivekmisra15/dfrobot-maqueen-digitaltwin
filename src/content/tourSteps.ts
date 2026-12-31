export type TourAnchor =
  | 'editor'
  | 'transport'
  | 'arena'
  | 'dashboard'
  | 'console'
  | 'utilities';

export interface TourStep {
  id: string;
  anchor: TourAnchor;
  title: string;
  subtitle: string;
  body: string;
  tip: string;
  preferredPlacement: 'right' | 'left' | 'bottom' | 'top';
}

/**
 * Tour 101 (Beginner): 6 concise high-level steps covering the core workbench panes.
 */
export const WORKBENCH_TOUR_STEPS: TourStep[] = [
  {
    id: 'tour-editor',
    anchor: 'editor',
    title: '1. Real MicroPython Code Editor',
    subtitle: 'Left Pane (Top)',
    body: 'Write or paste real BBC micro:bit V2 MicroPython here. Use the built-in maqueen helper library OR direct microbit I2C/GPIO commands.',
    tip: 'Click "+ New Module" anytime to write and import your own reusable .py files.',
    preferredPlacement: 'right',
  },
  {
    id: 'tour-transport',
    anchor: 'transport',
    title: '2. Run, Pause, Single-Step & Speed',
    subtitle: 'Top Center Controls',
    body: 'Press Run to execute inside WebAssembly MicroPython. Use Step to run one line at a time, Pause to inspect sensors mid-motion, or change speed from 0.25× to 4×.',
    tip: 'Even an infinite "while True:" loop stays 100% responsive — Stop halts it immediately.',
    preferredPlacement: 'bottom',
  },
  {
    id: 'tour-arena',
    anchor: 'arena',
    title: '3. 2D Robot Driving Arena',
    subtitle: 'Center Pane',
    body: 'Watch your Maqueen Lite drive, steer, glow, and detect lines or obstacles in real time across 6 built-in courses.',
    tip: 'Click "Edit Arena" in the arena bar whenever you want to paint tape or drag obstacles live!',
    preferredPlacement: 'left',
  },
  {
    id: 'tour-dashboard',
    anchor: 'dashboard',
    title: '4. Slide-Out Maqueen & micro:bit Hardware',
    subtitle: 'Right Side Pane',
    body: 'Every component has its own live indicator: motors, headlights (P8/P12), 4× RGB LEDs (P15), P0 buzzer switch, line sensors, servos, and the micro:bit V2 board. By default it tucks neatly into the right-edge "Hardware" tab — and dynamically resizes Code & Arena when opened so nothing is ever covered!',
    tip: 'Click the ▶ button (or the top-right sidebar icon) anytime to tuck/open it — and micro:bit/IR missions open it automatically.',
    preferredPlacement: 'left',
  },
  {
    id: 'tour-console',
    anchor: 'console',
    title: '5. Console & Live Inspector',
    subtitle: 'Left Pane (Bottom)',
    body: 'See print() output and error messages in Console. Switch tabs here whenever you want live telemetry charts, GPIO pin states, or I2C packets.',
    tip: 'Want a deep dive into Charts, Pins, I2C, and Builder tabs? Run "Workbench 102 Tour" from Learn ▾!',
    preferredPlacement: 'right',
  },
  {
    id: 'tour-utilities',
    anchor: 'utilities',
    title: '6. Missions, Learn ▾, Project ▾ & Theme',
    subtitle: 'Top Right Toolbar',
    body: 'Open Missions for 17 guided experiments, open Learn ▾ anytime for Hardware 101 or Tours, open Project ▾ to Save or export a real micro:bit .hex file, or switch between Paper Lab (Light) and Night Lab (Dark).',
    tip: 'Hover over any button in the simulator for a quick plain-English description.',
    preferredPlacement: 'bottom',
  },
];

/**
 * Tour 102 (Power Tools & Tabs): User-triggered only via Learn ▾, never shown automatically.
 * Covers the deeper multi-tab inspector, live Arena Builder, IR & Config, V2 Sensors, and .hex flashing.
 */
export const WORKBENCH_102_TOUR_STEPS: TourStep[] = [
  {
    id: 'tour102-editor-step',
    anchor: 'editor',
    title: '1. Multi-File Modules & Single-Step Debugging',
    subtitle: 'Code + Stepper',
    body: 'Create custom .py libraries with "+ New Module" (or create your own maqueen.py to override the built-in helper). Click Step in the top bar to walk line-by-line with amber highlighting that automatically follows imports across tabs!',
    tip: 'Try Mission 15 (Custom Library) with Step to watch execution jump from main.py into my_effects.py.',
    preferredPlacement: 'right',
  },
  {
    id: 'tour102-inspector-tabs',
    anchor: 'console',
    title: '2. Inspector Tabs: Charts, Pins, I2C & Events',
    subtitle: 'Deep Diagnostics',
    body: 'Switch tabs below the editor to inspect: Charts (real-time Commanded PWM vs. Actual Wheel Speed & ultrasonic traces), Pins (all 21 micro:bit pins P0–P20), I2C (raw 0x10 motor packets), and Events (collisions, IR, pin conflicts).',
    tip: 'Click any blue "main.py:12" link inside I2C or Events to jump straight to the exact Python line!',
    preferredPlacement: 'right',
  },
  {
    id: 'tour102-arena-builder',
    anchor: 'arena',
    title: '3. Live Arena Builder & Physics Modes',
    subtitle: 'Edit Arena + Realistic Mode',
    body: 'Click "Edit Arena" to reveal Move, Tape (16–48 mm), Erase, + Block, + Pillar, Start Pose aiming, Undo, Save, and .arena.json Export/Import — every edit updates sensors in under 2 ms even while code runs!',
    tip: 'Flip Ideal → Realistic mid-run to test your code against real motor deadzone (PWM 32), 65 ms lag, and wheel drift.',
    preferredPlacement: 'left',
  },
  {
    id: 'tour102-hardware-tabs',
    anchor: 'dashboard',
    title: '4. Hardware Tabs: IR & Config + V2 Sensors',
    subtitle: 'Right Pane Sub-Tabs',
    body: 'Open "IR & Config" to drive with the 21-key NEC IR Remote (P16), toggle optional HC-SR04 or Servos S1/S2, attach Gravity modules, and see live pin-conflict rules. Open "V2 Sensors" for Accelerometer/Shake, Auto Compass, Sound, Temp & Radio.',
    tip: 'Flip "Buzzer P0: ON/OFF" on the Maqueen card to hear how the physical slide switch separates P0 from the V2 speaker.',
    preferredPlacement: 'left',
  },
  {
    id: 'tour102-project-export',
    anchor: 'utilities',
    title: '5. Real Hardware .hex Export & Compatibility Matrix',
    subtitle: 'Project ▾ Menu',
    body: 'Open Project ▾ to Save multi-file workspaces locally, download a flashable BBC micro:bit V2 .hex file (automatically bundling main.py, custom modules, and maqueen.py completely offline), or inspect the Compatibility Matrix.',
    tip: 'Inside Missions, click "Copy QR Link (?m=...)" to generate permanent direct links for classrooms or books.',
    preferredPlacement: 'bottom',
  },
];
