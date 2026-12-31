export interface HardwareHotspot {
  id: string;
  board: 'microbit' | 'maqueen';
  label: string;
  shortLabel: string;
  pinsOrBus: string;
  summary: string;
  analogy: string;
  watchWhere: string;
  /** SVG coordinate in viewBox 0..320 x 0..240 */
  x: number;
  y: number;
  snippetTitle: string;
  snippetCode: string;
  snippetArenaId?: string;
}

export interface PythonCheatCard {
  id: string;
  title: string;
  subtitle: string;
  accent: 'sky' | 'emerald' | 'amber' | 'violet';
  code: string;
}

/**
 * Crisp 5-second showcase used by the Welcome Preview modal's "Watch 5-Second Live Preview" button.
 */
export const LIVE_PREVIEW_SNIPPET = {
  title: 'Quick Preview: Meet Maqueen Lite',
  arenaId: 'open-practice',
  code: `from microbit import *
import maqueen

print("Welcome! Watching Maqueen Lite drive, glow & sweep...")
display.show(Image.HAPPY)

try:
    # 1. Headlights & RGB underglow ON
    maqueen.set_headlights(maqueen.BOTH, 1)
    maqueen.set_rgb_lights(0, 255, 40, 40)
    maqueen.set_rgb_lights(1, 0, 220, 120)
    maqueen.set_rgb_lights(2, 0, 140, 255)
    maqueen.set_rgb_lights(3, 200, 60, 255)
    maqueen.play_buzzer(659, 120)

    # 2. Drive a smooth forward arc while sweeping Servo S1
    maqueen.set_servo_angle(maqueen.S1, 40)
    maqueen.set_motor_speed(180, 110)
    sleep(900)

    # 3. Curve the other way & flash icons
    display.show(Image.HEART)
    maqueen.set_servo_angle(maqueen.S1, 140)
    maqueen.set_motor_speed(110, 180)
    sleep(900)

    # 4. Clean stop & chime
    maqueen.motor_stop()
    maqueen.set_servo_angle(maqueen.S1, 90)
    maqueen.play_buzzer(880, 160)
    display.show(Image.YES)
    print("Preview complete! Try editing the speeds or colors above.")
finally:
    maqueen.motor_stop()
    maqueen.set_headlights(maqueen.BOTH, 0)
    maqueen.clear_rgb()
`,
};

/**
 * BBC micro:bit V2 ("The Brain") interactive hotspots for Learn 101.
 * Coordinates match the 320x240 SVG diagram in Learn101Modal.tsx.
 */
export const MICROBIT_101_HOTSPOTS: HardwareHotspot[] = [
  {
    id: 'mb-led-matrix',
    board: 'microbit',
    label: '5×5 Red LED Matrix',
    shortLabel: '5×5 LEDs',
    pinsOrBus: 'display.* (25 LEDs, 0–9 brightness)',
    summary:
      'A grid of 25 red LEDs built right into the front of the micro:bit V2. You can show built-in icons like Image.HEART, scroll messages, or control individual pixels from brightness 0 (off) to 9 (brightest).',
    analogy: 'Like a tiny 5×5 stadium scoreboard that also doubles as a light sensor.',
    watchWhere: 'Watch the BBC micro:bit V2 card on the bottom-right panel.',
    x: 160,
    y: 112,
    snippetTitle: '101: micro:bit 5×5 LED Matrix',
    snippetCode: `from microbit import *

print("Showing icons & custom pixel brightness on the 5x5 matrix...")
display.show(Image.HEART)
sleep(450)
display.show(Image.HAPPY)
sleep(450)

# Light up the 4 corners and center pixel
display.clear()
for x, y in [(0, 0), (4, 0), (0, 4), (4, 4), (2, 2)]:
    display.set_pixel(x, y, 9)
    sleep(150)

print("Done! Try changing (2, 2) or Image.HAPPY.")
`,
  },
  {
    id: 'mb-buttons-ab',
    board: 'microbit',
    label: 'Buttons A & B',
    shortLabel: 'Buttons A/B',
    pinsOrBus: 'button_a (P5) · button_b (P11)',
    summary:
      'Two tactile push-buttons flanking the LED matrix. Use button_a.is_pressed() to check if a button is held down right now, or button_a.was_pressed() to catch clicks since the last check.',
    analogy: 'Your robot’s built-in Start / Mode buttons — no extra wiring needed.',
    watchWhere: 'Click buttons A and B on the virtual micro:bit card while the program runs!',
    x: 68,
    y: 112,
    snippetTitle: '101: micro:bit Buttons A & B',
    snippetCode: `from microbit import *

print("Click Button A or Button B on the micro:bit card (bottom-right)!")
display.show("?")

for _ in range(80):
    if button_a.was_pressed():
        display.show("A")
        print("Button A pressed!")
    if button_b.was_pressed():
        display.show("B")
        print("Button B pressed!")
    sleep(50)

print("Button demo finished — press Run to test again.")
`,
  },
  {
    id: 'mb-touch-logo',
    board: 'microbit',
    label: 'Gold Capacitive Touch Logo',
    shortLabel: 'Touch Logo',
    pinsOrBus: 'pin_logo.is_touched() (V2 exclusive)',
    summary:
      'Exclusive to micro:bit V2! The shiny gold logo at the top acts like a third touch-sensitive button — just like a smartphone screen.',
    analogy: 'A secret touch button hidden inside the micro:bit logo.',
    watchWhere: 'Click the gold oval logo at the top of the micro:bit V2 card.',
    x: 160,
    y: 44,
    snippetTitle: '101: micro:bit V2 Touch Logo',
    snippetCode: `from microbit import *
import music

print("Click the gold logo at the top of the micro:bit V2!")
display.show(Image.ASLEEP)

for _ in range(60):
    if pin_logo.is_touched():
        display.show(Image.SURPRISED)
        music.pitch(880, 140)
        print("Gold logo touched!")
        sleep(200)
        display.show(Image.HAPPY)
    sleep(50)
`,
  },
  {
    id: 'mb-speaker-mic',
    board: 'microbit',
    label: 'V2 Speaker & Microphone',
    shortLabel: 'Speaker / Mic',
    pinsOrBus: 'music.* · speaker · microphone.sound_level()',
    summary:
      'micro:bit V2 has a built-in rear speaker and front microphone. Remember: on Maqueen Lite, music.play() plays through BOTH the V2 speaker and the Maqueen P0 buzzer unless you turn speaker.off() or flip the Maqueen P0 buzzer switch.',
    analogy: 'Your robot’s voice and ears — great for sound alerts and clap-activated driving.',
    watchWhere: 'Make sure audio is unmuted (top-right speaker icon) and check the V2 Sensors tab.',
    x: 248,
    y: 54,
    snippetTitle: '101: micro:bit V2 Speaker & Mic',
    snippetCode: `from microbit import *
import music

print("Playing built-in melody on V2 speaker...")
display.show(Image.MUSIC_QUAVER)
music.play(music.BA_DING)

level = microphone.sound_level()
print("Current microphone sound level (0-255):", level)
display.show(Image.YES)
`,
  },
  {
    id: 'mb-imu-sensors',
    board: 'microbit',
    label: 'Accelerometer, Compass & Temp',
    shortLabel: 'Sensors',
    pinsOrBus: 'accelerometer · compass · temperature()',
    summary:
      'Built inside the micro:bit board are a 3-axis motion sensor (tilt & shake), a digital compass (heading 0–359° that tracks your robot’s live arena direction!), and a chip temperature sensor in °C.',
    analogy: 'The same kind of motion & compass chip inside a smartphone or drone.',
    watchWhere: 'Watch the Console and try adjusting sliders in the "V2 Sensors" tab on the right.',
    x: 252,
    y: 112,
    snippetTitle: '101: Motion, Compass & Temperature',
    snippetCode: `from microbit import *

print("Reading micro:bit V2 onboard sensors...")
print("Temperature (C):", temperature())
print("Compass heading (deg):", compass.heading())
print("Accel (X, Y, Z mg):", accelerometer.get_values())
display.show(Image.YES)
`,
  },
  {
    id: 'mb-edge-connector',
    board: 'microbit',
    label: 'Edge Connector (Brain → Maqueen)',
    shortLabel: 'Edge Pins',
    pinsOrBus: 'P0–P16 GPIO · I2C (P19 SCL / P20 SDA)',
    summary:
      'The gold stripes along the bottom slide straight into the Maqueen Lite’s black edge slot. That single connector carries power (3V/GND), direct pins for LEDs/sensors (P0, P1, P2, P8, P12–P16), and the two-wire I2C bus (P19/P20) that commands Maqueen’s motors.',
    analogy: 'Like plugging a game cartridge into a console — the micro:bit is the brain, and the Maqueen is the body.',
    watchWhere: 'Open the "Pins" and "I2C Bus" tabs below the code editor after running!',
    x: 160,
    y: 204,
    snippetTitle: '101: Edge Connector & I2C Scan',
    snippetCode: `from microbit import *

devices = i2c.scan()
print("I2C devices connected through the edge slot:", [hex(d) for d in devices])
pin8.write_digital(1)
sleep(400)
pin8.write_digital(0)
print("Flashed Maqueen left headlight directly via pin8!")
`,
  },
];

/**
 * DFRobot Maqueen Lite 4.2 ("The Body") interactive hotspots for Learn 101.
 * Coordinates match the 320x240 top-down chassis SVG in Learn101Modal.tsx.
 */
export const MAQUEEN_101_HOTSPOTS: HardwareHotspot[] = [
  {
    id: 'mq-core-slot',
    board: 'maqueen',
    label: 'micro:bit Slot & I2C 0x10 Core',
    shortLabel: 'I2C 0x10 Core',
    pinsOrBus: 'I2C Address 0x10 (P19 SCL / P20 SDA)',
    summary:
      'Your micro:bit plugs upright into this slot. Underneath sits Maqueen’s STM8 coprocessor at I2C address 0x10 — it receives compact byte commands from your Python code to drive the motors and servos safely without overloading micro:bit pins.',
    analogy: 'Maqueen’s dedicated motor controller — your micro:bit sends short instructions and the 0x10 chip handles the heavy electrical work.',
    watchWhere: 'Check the Console and the "I2C Bus" tab below the editor to see live 0x10 transactions!',
    x: 160,
    y: 118,
    snippetTitle: '101: Read Maqueen Core Firmware (0x10)',
    snippetCode: `from microbit import *
import maqueen

print("I2C devices found:", [hex(a) for a in i2c.scan()])
print("Maqueen coprocessor version:", maqueen.read_version())
display.show(Image.YES)
`,
  },
  {
    id: 'mq-motors',
    board: 'maqueen',
    label: 'Left & Right N20 Gear Motors',
    shortLabel: 'N20 Motors',
    pinsOrBus: 'I2C 0x10 · Reg 0x00 (Left) · Reg 0x02 (Right)',
    summary:
      'Two independent geared DC motors controlled by PWM speed (0–255) and direction (FORWARD / BACKWARD). Driving both equally goes straight; giving them different speeds steers smoothly; reversing one spins in place (differential drive)!',
    analogy: 'Just like tank tracks or a wheelchair — each wheel has its own throttle.',
    watchWhere: 'Watch the robot drive in the 2D Arena and check Left/Right Motor bars on the Hardware Dashboard.',
    x: 68,
    y: 132,
    snippetTitle: '101: Differential-Drive Motors',
    snippetArenaId: 'open-practice',
    snippetCode: `from microbit import *
import maqueen

try:
    print("1) Forward straight")
    maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 160)
    sleep(650)

    print("2) Spin right in place")
    maqueen.set_motor_speed(140, -140)
    sleep(450)

    print("3) Stop cleanly")
    maqueen.motor_stop()
finally:
    maqueen.motor_stop()
`,
  },
  {
    id: 'mq-headlights',
    board: 'maqueen',
    label: 'Front Red Headlights',
    shortLabel: 'Headlights',
    pinsOrBus: 'GPIO P8 (Left) · GPIO P12 (Right)',
    summary:
      'Two bright red LEDs at the front left and front right of the robot. Because they wire directly to micro:bit digital pins P8 and P12, you can switch them using maqueen.set_headlights() OR raw pin8.write_digital(1).',
    analogy: 'Car turn signals — great for signaling which way your robot is about to steer.',
    watchWhere: 'Watch the front red beams in the 2D Arena AND the P8/P12 indicators on the Hardware Dashboard.',
    x: 102,
    y: 54,
    snippetTitle: '101: Front Headlights (P8 & P12)',
    snippetArenaId: 'open-practice',
    snippetCode: `from microbit import *
import maqueen

try:
    for _ in range(3):
        maqueen.set_headlights(maqueen.LEFT, 1)
        maqueen.set_headlights(maqueen.RIGHT, 0)
        sleep(250)
        maqueen.set_headlights(maqueen.LEFT, 0)
        maqueen.set_headlights(maqueen.RIGHT, 1)
        sleep(250)
    print("Headlight test done!")
finally:
    maqueen.set_headlights(maqueen.BOTH, 0)
`,
  },
  {
    id: 'mq-rgb',
    board: 'maqueen',
    label: '4× RGB Ambient Underglow LEDs',
    shortLabel: '4× RGB (P15)',
    pinsOrBus: 'GPIO P15 · WS2812B NeoPixel (indices 0–3)',
    summary:
      'Four full-color addressable LEDs mounted underneath the chassis. Each LED (0, 1, 2, 3) takes an (R, G, B) color from 0–255, letting you display status colors, brake lights, or rainbow effects.',
    analogy: 'Four tiny smart mood lights under the car that you can color individually.',
    watchWhere: 'Look at the colored glow around the robot in the 2D Arena and the 4 numbered dots on the Maqueen board.',
    x: 160,
    y: 196,
    snippetTitle: '101: 4× RGB Underglow (P15)',
    snippetArenaId: 'open-practice',
    snippetCode: `from microbit import *
import maqueen

try:
    maqueen.set_rgb_lights(0, 255, 0, 0)    # Red
    maqueen.set_rgb_lights(1, 0, 255, 0)    # Green
    maqueen.set_rgb_lights(2, 0, 120, 255)  # Blue
    maqueen.set_rgb_lights(3, 255, 180, 0)  # Gold
    print("All 4 RGB underglow LEDs lit!")
    sleep(1000)
finally:
    maqueen.clear_rgb()
`,
  },
  {
    id: 'mq-line-sensors',
    board: 'maqueen',
    label: 'Infrared Line-Tracking Sensors',
    shortLabel: 'Line P13/P14',
    pinsOrBus: 'GPIO P13 (Left) · GPIO P14 (Right) · 0=Black, 1=White',
    summary:
      'Two downward-facing infrared reflectance sensors mounted under the nose. White floor reflects IR light back (reading 1); matte-black tape absorbs IR light (reading 0). Comparing Left and Right lets your robot follow tracks!',
    analogy: 'Two downward-looking flashlights that check whether the floor beneath each side is dark tape or bright white.',
    watchWhere: 'Loads the Straight Line Track — watch P13 & P14 on the Hardware Dashboard and Console!',
    x: 160,
    y: 66,
    snippetTitle: '101: Line-Tracking Sensors (P13/P14)',
    snippetArenaId: 'straight-line-track',
    snippetCode: `from microbit import *
import maqueen

try:
    maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 120)
    for step in range(8):
        left = maqueen.read_line_sensor(maqueen.LEFT)
        right = maqueen.read_line_sensor(maqueen.RIGHT)
        print("Step %d -> Left(P13)=%d Right(P14)=%d (0=Black, 1=White)" % (step, left, right))
        sleep(150)
finally:
    maqueen.motor_stop()
`,
  },
  {
    id: 'mq-buzzer',
    board: 'maqueen',
    label: 'Passive Buzzer & Slide Switch',
    shortLabel: 'Buzzer (P0)',
    pinsOrBus: 'GPIO P0 PWM (behind physical ON/OFF slide switch)',
    summary:
      'Maqueen includes an onboard passive buzzer on pin P0 for custom tones and alarms. A physical slide switch disconnects it if you ever want to plug a Gravity expansion sensor into P0 instead.',
    analogy: 'A programmable car horn with its own hardware mute switch.',
    watchWhere: 'Watch "Buzzer P0: ON" in the top-right of the Maqueen board and listen for the 3-note chime!',
    x: 248,
    y: 132,
    snippetTitle: '101: Maqueen Passive Buzzer (P0)',
    snippetArenaId: 'open-practice',
    snippetCode: `from microbit import *
import maqueen

try:
    for freq in (523, 659, 784, 1046):
        print("Playing %d Hz on Maqueen P0 buzzer..." % freq)
        maqueen.play_buzzer(freq, 150)
        sleep(40)
finally:
    maqueen.stop_buzzer()
`,
  },
  {
    id: 'mq-ultrasonic',
    board: 'maqueen',
    label: 'HC-SR04 Ultrasonic Distance Sensor',
    shortLabel: 'Ultrasonic',
    pinsOrBus: 'Optional Plug-In · P1 (TRIG) & P2 (ECHO)',
    summary:
      'Plugs into the 4-pin front header and sends out an ultrasonic sound pulse, timing how long the echo takes to bounce back from walls or obstacles (2–400 cm). Note: using it occupies pins P1 and P2.',
    analogy: 'Just like bat echolocation — shout a tiny high-pitched ping and time the echo!',
    watchWhere: 'Loads the Obstacle Course — watch the blue ultrasonic cone hitting Block A in the 2D Arena!',
    x: 160,
    y: 26,
    snippetTitle: '101: Ultrasonic Distance (HC-SR04)',
    snippetArenaId: 'obstacle-course',
    snippetCode: `from microbit import *
import maqueen

for i in range(4):
    cm = maqueen.read_ultrasonic_distance()
    print("Reading %d: Obstacle distance = %s cm" % (i + 1, cm))
    sleep(200)
`,
  },
  {
    id: 'mq-ir-servos',
    board: 'maqueen',
    label: 'NEC IR Receiver & Servo Ports (S1/S2)',
    shortLabel: 'IR & Servos',
    pinsOrBus: 'IR: GPIO P16 (NEC) · Servos: I2C 0x10 (0x14 / 0x15)',
    summary:
      'Maqueen has a 38 kHz infrared receiver on P16 for remote-control buttons, plus two 3-pin servo headers (S1 and S2) driven through I2C 0x10 for arms, grippers, or scanning turrets (0°–180°).',
    analogy: 'A TV remote receiver plus two robotic wrist joints.',
    watchWhere: 'Watch the Servo S1 dial on the Hardware Dashboard AND the swinging arm on the robot in the 2D Arena!',
    x: 222,
    y: 54,
    snippetTitle: '101: Servo S1 Sweep (0°–180°)',
    snippetArenaId: 'open-practice',
    snippetCode: `from microbit import *
import maqueen

for angle in (30, 90, 150, 90):
    print("Setting Servo S1 to %d degrees" % angle)
    maqueen.set_servo_angle(maqueen.S1, angle)
    sleep(350)
print("Servo sweep done! Try the IR & Config tab for the 21-key IR remote.")
`,
  },
];

export const PYTHON_101_CARDS: PythonCheatCard[] = [
  {
    id: 'py-basics',
    title: 'Core MicroPython Structure',
    subtitle: 'Loops, decisions, timing, and safe try/finally motor shutdown',
    accent: 'sky',
    code: `from microbit import *
import maqueen

try:
    for i in range(4):          # Repeat 4 times
        maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 150)
        sleep(500)              # Wait 500 milliseconds
        if maqueen.read_ultrasonic_distance() < 20:
            break               # Stop early if obstacle is close
finally:
    maqueen.motor_stop()        # Always runs even if you press Stop!`,
  },
  {
    id: 'py-microbit',
    title: 'BBC micro:bit V2 Essentials',
    subtitle: 'LED matrix, buttons, touch logo, speaker, and onboard sensors',
    accent: 'violet',
    code: `from microbit import *
import music

display.show(Image.HAPPY)       # Built-in icon (HEART, YES, ARROW_N...)
display.scroll("HI", delay=80)  # Scroll text across 5x5 LEDs
if button_a.was_pressed():
    music.play(music.BA_DING)   # Play melody on V2 speaker + P0
if pin_logo.is_touched():
    print("Temp:", temperature(), "Heading:", compass.heading())`,
  },
  {
    id: 'py-maqueen',
    title: 'maqueen.py Helper Functions',
    subtitle: '100% pure-MicroPython library bundled automatically into .hex exports',
    accent: 'emerald',
    code: `import maqueen

maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 180)
maqueen.set_motor_speed(160, -160)             # Signed -255..255 (L, R)
maqueen.motor_stop()                           # Stop both wheels
maqueen.set_headlights(maqueen.LEFT, 1)        # P8 / P12 (1=ON, 0=OFF)
maqueen.set_rgb_lights(0, 255, 0, 128)         # Index 0..3, R, G, B
maqueen.play_buzzer(880, 200)                  # P0 buzzer: Hz, ms
maqueen.set_servo_angle(maqueen.S1, 90)        # S1 / S2: 0..180 deg
left = maqueen.read_line_sensor(maqueen.LEFT)  # 0=Black, 1=White
cm = maqueen.read_ultrasonic_distance()        # cm (-1 if no echo)`,
  },
  {
    id: 'py-raw-hw',
    title: 'Direct Hardware Access (No maqueen.py)',
    subtitle: 'Talk directly to I2C 0x10 and GPIO pins — works identically on real hardware',
    accent: 'amber',
    code: `from microbit import *

# Motors via I2C 0x10: bytearray([motor_reg, dir, speed])
# motor_reg: 0x00=Left, 0x02=Right | dir: 0=FWD, 1=REV | speed: 0..255
i2c.write(0x10, bytearray([0x00, 0, 160]))
i2c.write(0x10, bytearray([0x02, 0, 160]))
sleep(500)
i2c.write(0x10, bytearray([0x00, 0, 0]))
i2c.write(0x10, bytearray([0x02, 0, 0]))

# Direct GPIO: Headlights (P8/P12) & Line Sensors (P13/P14)
pin8.write_digital(1)
print("Line L/R:", pin13.read_digital(), pin14.read_digital())`,
  },
];

/**
 * All built-in quick snippet strings (used so switching between built-in snippets
 * does not overwrite a student's saved auto-backup draft).
 */
export const BUILTIN_SNIPPET_CODES: ReadonlySet<string> = new Set([
  LIVE_PREVIEW_SNIPPET.code.trim(),
  ...MICROBIT_101_HOTSPOTS.map((h) => h.snippetCode.trim()),
  ...MAQUEEN_101_HOTSPOTS.map((h) => h.snippetCode.trim()),
]);
