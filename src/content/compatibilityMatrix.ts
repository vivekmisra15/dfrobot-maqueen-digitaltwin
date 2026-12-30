export type SupportLevel = 'full' | 'approx' | 'unsupported';

export interface CompatibilityRow {
  domain: 'micro:bit V2' | 'Maqueen Lite 4.2' | 'Physics & Sensors' | 'Workflow & Export';
  feature: string;
  apiOrPin: string;
  status: SupportLevel;
  notes: string;
}

export const COMPATIBILITY_MATRIX: CompatibilityRow[] = [
  // BBC micro:bit V2
  {
    domain: 'micro:bit V2',
    feature: '5×5 LED Matrix (display & Image)',
    apiOrPin: 'display.show, scroll, set_pixel, Image.*',
    status: 'full',
    notes: 'Full 0–9 brightness levels, built-in icons, wait=False animations, Image math, and P3/P4/P6/P7/P9/P10 display-pin conflict warnings.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'Buttons A, B & Capacitive Touch Logo',
    apiOrPin: 'button_a, button_b, pin_logo',
    status: 'full',
    notes: 'Independent was_pressed() and get_presses() counters matching real V2 MicroPython firmware.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'Onboard Speaker & Music Melodies',
    apiOrPin: 'speaker, music.play, music.pitch',
    status: 'full',
    notes: 'Synthesized via Web Audio API with authentic V2 dual-output routing (drives both V2 speaker and P0 unless speaker.off() or pin=None).',
  },
  {
    domain: 'micro:bit V2',
    feature: 'GPIO Digital, Analog & PWM',
    apiOrPin: 'pin0..pin20, write_digital, write_analog, set_analog_period*',
    status: 'full',
    notes: 'All 21 edge pins modeled with live Pin Inspector and hardware pin-sharing conflict diagnostics.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'I2C Master Bus',
    apiOrPin: 'i2c.init, scan, write, read (P19/P20)',
    status: 'full',
    notes: 'Authentic OSError(19) ENODEV on unmapped addresses; live hex transaction monitor with source-line jump.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'NeoPixel WS2812B Driver',
    apiOrPin: 'neopixel.NeoPixel(pin15, 4)',
    status: 'full',
    notes: 'Standard MicroPython neopixel API controlling all 4 Maqueen RGB underglow LEDs on P15.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'Pulse Timing & Virtual Clock',
    apiOrPin: 'machine.time_pulse_us, utime.sleep*, ticks_*',
    status: 'full',
    notes: 'Microsecond-accurate virtual waveforms locked to deterministic 2 ms VirtualClock.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'Accelerometer & Compass (IMU)',
    apiOrPin: 'accelerometer.*, compass.heading',
    status: 'approx',
    notes: 'Coupled to 2D Arena robot heading and collision shock ("shake") by default, plus manual slider overrides. 3D tilt/roll is simplified to manual sliders.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'Temperature, Light & Microphone',
    apiOrPin: 'temperature(), display.read_light_level(), microphone.*',
    status: 'approx',
    notes: 'Driven interactively via V2 Sensors sliders (no host microphone capture or thermal die model).',
  },
  {
    domain: 'micro:bit V2',
    feature: 'Radio Messaging',
    apiOrPin: 'radio.on, config, send, receive',
    status: 'approx',
    notes: 'Virtual single-board RX injector and TX event logging; multi-robot RF networking not yet simulated.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'SPI & UART Buses',
    apiOrPin: 'spi.*, uart.*',
    status: 'approx',
    notes: 'UART writes stream to Console; SPI runs in diagnostic loopback mode with explicit event warnings.',
  },
  {
    domain: 'micro:bit V2',
    feature: 'Speech Synth, AudioFrame, Data Log & BLE',
    apiOrPin: 'speech, audio, log, os flash',
    status: 'unsupported',
    notes: 'Not yet modeled; out of core robotics scope for v1.0.',
  },

  // Maqueen Lite 4.2
  {
    domain: 'Maqueen Lite 4.2',
    feature: 'I2C Coprocessor (Motors & Servos)',
    apiOrPin: 'I2C 0x10 (0x00 L, 0x02 R, 0x14 S1, 0x15 S2, 0x32/0x33 Ver)',
    status: 'full',
    notes: 'Supports individual motor writes, 5-byte bulk motor writes, Servo S1/S2 (0–180°), and firmware version "V4.2". Works identically with or without maqueen.py.',
  },
  {
    domain: 'Maqueen Lite 4.2',
    feature: 'Front Headlights & 4× RGB Underglow',
    apiOrPin: 'P8 (L), P12 (R), P15 (4× RGB)',
    status: 'full',
    notes: 'Independently controlled and rendered on both the Hardware Dashboard and 2D Arena.',
  },
  {
    domain: 'Maqueen Lite 4.2',
    feature: 'Onboard Passive Buzzer + Physical Switch',
    apiOrPin: 'P0 + Physical Slide Switch',
    status: 'full',
    notes: 'Distinct square-wave buzzer voice gated by interactive PCB slide switch; warns on P0 Gravity conflicts.',
  },
  {
    domain: 'Maqueen Lite 4.2',
    feature: 'Dual IR Line-Tracking Sensors',
    apiOrPin: 'P13 (Left), P14 (Right) — 0=Black, 1=White',
    status: 'full',
    notes: '5-point optical spot sampling directly from the WYSIWYG 2 mm/px arena floor raster (or Manual Bench toggles).',
  },
  {
    domain: 'Maqueen Lite 4.2',
    feature: 'HC-SR04 Ultrasonic Distance Sensor',
    apiOrPin: 'P1 (TRIG), P2 (ECHO) — Optional Module',
    status: 'approx',
    notes: '9-ray ±15° acoustic cone with realistic 450 µs burst delay and 58.3 µs/cm echo pulse; ignores acoustic multipath/angled specular reflections.',
  },
  {
    domain: 'Maqueen Lite 4.2',
    feature: '38 kHz NEC Infrared Receiver',
    apiOrPin: 'P16 (Idle HIGH, Active-Low NEC Frame)',
    status: 'full',
    notes: 'Generates authentic 32-bit NEC pulse trains decoded in pure MicroPython via time_pulse_us; interactive 21-key remote.',
  },
  {
    domain: 'Maqueen Lite 4.2',
    feature: 'Gravity Expansion Ports & External I2C',
    apiOrPin: 'P0, P1, P2 & External I2C 0x48',
    status: 'full',
    notes: 'Configurable Digital In/Out, Analog In, PWM Out, and external I2C register sensor with live pin-conflict detection.',
  },

  // Physics & Sensors
  {
    domain: 'Physics & Sensors',
    feature: '2D Differential-Drive Kinematics',
    apiOrPin: 'Ideal Mode & Realistic Maqueen Mode (dt = 2 ms)',
    status: 'approx',
    notes: 'Baseline ROB0148 geometry (43 mm wheels, 74 mm track, 133 RPM N20). Realistic mode models PWM deadzone (32), 65 ms inertia lag, 4.2V battery, and L/R mismatch — real floor friction and battery discharge vary by unit.',
  },
  {
    domain: 'Physics & Sensors',
    feature: '2D Collision Solver',
    apiOrPin: 'Circular Chassis (R = 43 mm) vs Walls/Rects/Circles',
    status: 'approx',
    notes: 'Smooth MTV wall sliding and bumper impact impulses; obstacles are static (not pushable).',
  },

  // Workflow & Export
  {
    domain: 'Workflow & Export',
    feature: 'Multi-File Projects, Custom maqueen.py & Debugging',
    apiOrPin: 'CodeMirror 6, Single-Step, Telemetry Charts, IndexedDB',
    status: 'full',
    notes: 'Create/import custom .py modules, single-step line-by-line, jump from hardware logs to source lines, and save projects/courses locally.',
  },
  {
    domain: 'Workflow & Export',
    feature: 'Physical micro:bit V2 Export (.hex & .py bundle)',
    apiOrPin: 'Universal Hex (V2 MicroPython + main.py + modules + maqueen.py)',
    status: 'full',
    notes: 'Exports a ready-to-flash BBC micro:bit V2 .hex file bundling your Python files directly in the browser (plus standalone .py downloads).',
  },
];

export const SIMULATION_LIMITS: string[] = [
  'Wheel traction, carpet/tabletop friction, and tire slip vary on physical hardware; use Ideal Mode to learn algorithms and Realistic Mode to test robustness.',
  'Baseline motor constants (133 RPM N20, PWM deadzone 32, 65 ms lag, 4.2V battery) are documented ROB0148 estimates and can differ slightly between robot batches.',
  'HC-SR04 ultrasonic raycasting models a ±15° acoustic cone against static geometry and does not simulate soft-cloth sound absorption or multi-bounce echoes.',
  'Single-step execution pauses cleanly between instrumented statements/loops; C-level calls such as sleep(ms) execute smoothly to completion during a step.',
];
