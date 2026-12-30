import type { ProjectFile } from '../sim/runtime/RuntimeProtocol';

export type MissionCategory = 'basics' | 'outputs' | 'motors' | 'sensors' | 'autonomous';

export interface StarterProject {
  id: string;
  number: number;
  title: string;
  category: MissionCategory;
  description: string;
  goal: string;
  hardware: string[];
  expectedBehavior: string;
  observe: string;
  recommendedArenaId?: string;
  files: ProjectFile[];
}

/**
 * Complete catalog of 17 runnable MicroPython missions & reference programs
 * covering every core BBC micro:bit V2 and DFRobot Maqueen Lite 4.2 capability.
 * Every mission serves as both guided learning material and an automated regression test.
 */
export const GUIDED_MISSIONS: StarterProject[] = [
  {
    id: 'microbit-buttons-music',
    number: 1,
    title: '1. micro:bit Display, Buttons & Speaker',
    category: 'basics',
    description: 'Interactive BBC micro:bit V2 demo using the 5×5 LED matrix, Buttons A & B, Touch Logo, and onboard speaker.',
    goal: 'Learn how to display icons, scroll text, respond to button presses and capacitive touch, and play sounds on the micro:bit V2.',
    hardware: ['5×5 LED Matrix', 'Buttons A & B', 'Gold Touch Logo', 'V2 Rear Speaker'],
    expectedBehavior: 'Shows a happy face at boot; Button A increments a counter and flashes a heart; Button B scrolls "GO!" and plays POWER_UP; touching the gold logo plays an 880 Hz beep.',
    observe: 'Watch the BBC micro:bit V2 card on the right while clicking A, B, and the gold logo, and check the Console below for press logs.',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import music

display.show(Image.HAPPY)
print("micro:bit V2 ready! Press Button A, Button B, or touch the gold logo.")

count = 0
while True:
    if button_a.was_pressed():
        count += 1
        print("Button A pressed! Count =", count)
        display.show(Image.HEART)
        music.play(music.BA_DING, wait=False)
        sleep(300)
        display.show(str(count % 10))

    if button_b.was_pressed():
        print("Button B pressed! Playing melody...")
        display.scroll("GO!", delay=70, wait=False)
        music.play(music.POWER_UP)
        sleep(350)
        display.show(Image.HAPPY)

    if pin_logo.is_touched():
        display.show(Image.SURPRISED)
        music.pitch(880, 120)
        sleep(150)
        display.show(Image.HAPPY)

    sleep(20)
`,
      },
    ],
  },
  {
    id: 'front-headlights',
    number: 2,
    title: '2. Front Headlights (P8 & P12)',
    category: 'outputs',
    description: 'Independently controls the left (P8) and right (P12) red front LED headlights using both maqueen.py and direct GPIO pins.',
    goal: 'Understand how the Maqueen Lite front headlights connect directly to micro:bit pins P8 (Left) and P12 (Right).',
    hardware: ['Left Red LED (P8)', 'Right Red LED (P12)', 'GPIO Digital Output'],
    expectedBehavior: 'Alternates left and right headlights like turn signals, flashes both together, then turns them off cleanly.',
    observe: 'Open the Pins tab to see P8 and P12 flipping between D:1 and D:0 in exact sync with the red beams in the 2D Arena and Hardware Dashboard.',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Testing Left (P8) and Right (P12) red front headlights...")

try:
    for cycle in range(3):
        print("Cycle %d: Left ON" % (cycle + 1))
        maqueen.set_headlights(maqueen.LEFT, 1)
        maqueen.set_headlights(maqueen.RIGHT, 0)
        display.show(Image.ARROW_W)
        sleep(350)

        print("Cycle %d: Right ON" % (cycle + 1))
        maqueen.set_headlights(maqueen.LEFT, 0)
        maqueen.set_headlights(maqueen.RIGHT, 1)
        display.show(Image.ARROW_E)
        sleep(350)

    print("Both headlights ON (via raw pin8 & pin12)!")
    pin8.write_digital(1)
    pin12.write_digital(1)
    display.show(Image.YES)
    sleep(500)
finally:
    maqueen.set_headlights(maqueen.BOTH, 0)
    print("Headlights OFF.")
`,
      },
    ],
  },
  {
    id: 'rgb-underglow-lights',
    number: 3,
    title: '3. 4× RGB Ambient Underglow (P15)',
    category: 'outputs',
    description: 'Controls all four addressable WS2812B RGB underglow LEDs on pin P15 independently with rainbow chases and brightness dimming.',
    goal: 'Learn how NeoPixel RGB tuples (R, G, B) control each of the 4 underglow LEDs (indices 0–3) independently.',
    hardware: ['4× WS2812B RGB LEDs (P15)', 'neopixel library'],
    expectedBehavior: 'Lights LEDs 0–3 in distinct colors, rotates a rainbow chase around the chassis, fades brightness down, and clears all LEDs.',
    observe: 'Watch the 4 numbered RGB circles on the Maqueen Lite board AND the colored halos glowing around the robot in the 2D Arena.',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

palette = [
    (255, 0, 0),
    (255, 180, 0),
    (0, 255, 90),
    (0, 140, 255),
    (180, 0, 255),
]

print("Animating 4x WS2812B RGB underglow LEDs on P15...")
try:
    for step in range(10):
        for idx in range(4):
            r, g, b = palette[(step + idx) % len(palette)]
            maqueen.set_rgb_lights(idx, r, g, b)
        sleep(180)

    # Smooth cyan brightness fade
    for level in (240, 160, 80, 20, 0):
        maqueen.set_all_rgb(0, level, level)
        sleep(140)
    print("RGB animation complete!")
finally:
    maqueen.clear_rgb()
`,
      },
    ],
  },
  {
    id: 'buzzer-and-speaker',
    number: 4,
    title: '4. Onboard Buzzer (P0) vs V2 Speaker',
    category: 'outputs',
    description: 'Plays custom frequencies on the Maqueen P0 passive buzzer and compares dual-output audio with the micro:bit V2 rear speaker.',
    goal: 'Understand the difference between the Maqueen P0 passive buzzer (behind its physical slide switch) and the micro:bit V2 onboard speaker.',
    hardware: ['Maqueen Passive Buzzer (P0)', 'Physical P0 Buzzer Switch', 'micro:bit V2 Speaker'],
    expectedBehavior: 'Plays an ascending musical scale on the Maqueen P0 buzzer, then plays BA_DING through both the V2 speaker and P0 buzzer together.',
    observe: 'Try flipping the "Buzzer P0: ON/OFF" switch on the Maqueen card mid-run to hear how the physical slide switch disconnects P0 while the V2 speaker keeps playing.',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen
import music

scale = [262, 294, 330, 349, 392, 440, 494, 523]

try:
    print("1) Playing C-major scale on Maqueen P0 passive buzzer only...")
    display.show(Image.MUSIC_QUAVER)
    for hz in scale:
        maqueen.play_buzzer(hz, 140)
        sleep(30)

    sleep(200)
    print("2) Playing BA_DING on micro:bit V2 speaker + P0 buzzer together...")
    display.show(Image.MUSIC_QUAVERS)
    music.play(music.BA_DING)
    print("Audio test complete!")
finally:
    maqueen.stop_buzzer()
`,
      },
    ],
  },
  {
    id: 'motors-forward-backward',
    number: 5,
    title: '5. Motors Forward & Backward (0x10)',
    category: 'motors',
    description: 'Drives both N20 gear motors forward at slow and fast speeds, pauses, reverses cleanly back to the start, and stops.',
    goal: 'Learn how PWM speed (0–255) and direction (FORWARD / BACKWARD) control straight-line distance and velocity.',
    hardware: ['Left N20 Motor (I2C 0x10 reg 0x00)', 'Right N20 Motor (I2C 0x10 reg 0x02)'],
    expectedBehavior: 'Drives forward slowly, accelerates forward, pauses, reverses back toward the green Start marker, and stops.',
    observe: 'Open the Charts tab to compare Commanded PWM vs. Actual Wheel Speed — try switching between Ideal and Realistic modes to see the 65 ms motor inertia curve!',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Driving forward (slow -> fast), then reversing cleanly...")
try:
    display.show(Image.ARROW_E)
    maqueen.set_all_rgb(0, 220, 120)
    maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 100)
    sleep(600)

    maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 210)
    sleep(700)

    maqueen.motor_stop()
    maqueen.set_all_rgb(255, 180, 0)
    sleep(300)

    display.show(Image.ARROW_W)
    maqueen.set_all_rgb(255, 80, 0)
    maqueen.motor_run(maqueen.BOTH, maqueen.BACKWARD, 180)
    sleep(1150)

    maqueen.motor_stop()
    display.show(Image.YES)
    print("Forward/Backward test complete! Distance =", running_time(), "ms")
finally:
    maqueen.motor_stop()
    maqueen.clear_rgb()
`,
      },
    ],
  },
  {
    id: 'raw-i2c-motors',
    number: 6,
    title: '6. Independent Motors via Raw I2C (No maqueen.py)',
    category: 'motors',
    description: 'Controls left and right motors independently using standard micro:bit i2c.write(0x10, ...) without importing maqueen.py.',
    goal: 'See how differential steering works at the raw I2C byte level (register 0x00 = Left, 0x02 = Right, byte 1 = dir, byte 2 = PWM).',
    hardware: ['I2C Bus (P19 SCL / P20 SDA)', 'Maqueen Core 0x10', 'Left & Right Motors'],
    expectedBehavior: 'Left motor runs at PWM 50 while right motor runs at PWM 20 for 800 ms, steering in a gentle clockwise curve before stopping in finally.',
    observe: 'Switch to Realistic Mode and run again: right PWM=20 falls below the real N20 breakaway threshold (32), stalling the right tire into a tighter pivot! Check the I2C tab and click any file:line link.',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *

i2c.init()
print("I2C devices found:", [hex(a) for a in i2c.scan()])

try:
    # Left motor moves faster (reg 0x00, dir=0 fwd, pwm=50)
    i2c.write(0x10, bytearray([0, 0, 50]))

    # Right motor moves slowly (reg 0x02, dir=0 fwd, pwm=20)
    i2c.write(0x10, bytearray([2, 0, 20]))

    display.show(Image.ARROW_E)
    print("Driving gentle right curve for 800 ms...")
    sleep(800)

finally:
    # Stop both motors cleanly even if Stop is clicked early
    i2c.write(0x10, bytearray([0, 0, 0]))
    i2c.write(0x10, bytearray([2, 0, 0]))
    display.show(Image.YES)
    print("Motors stopped in finally block.")
`,
      },
    ],
  },
  {
    id: 'square-drive-pattern',
    number: 7,
    title: '7. Square Drive Pattern (Ideal vs Realistic)',
    category: 'motors',
    description: 'Drives Maqueen Lite in a crisp 4-sided square on the Open Practice Area — toggle Ideal vs Realistic physics to compare drift and inertia!',
    goal: 'Practice timed open-loop driving and 90° spot turns, and observe why real-world robots drift without sensor feedback.',
    hardware: ['Left & Right Motors (0x10)', 'Compass Heading', 'Headlights & RGB'],
    expectedBehavior: 'In Ideal Mode, traces a closed 4-sided square (~24 cm per side) and finishes back at heading 90°. In Realistic Mode, motor lag and L/R mismatch cause visible drift.',
    observe: 'Watch the blue trajectory trail and Compass readout in the Arena telemetry bar; try clicking Step to execute one command at a time!',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

# Ideal physics: max wheel speed ~299.4 mm/s, track width = 74 mm
# At PWM=160 -> ~188 mm/s; a 90 deg spot turn takes ~309 ms.
print("Starting Square Drive Pattern! Try Ideal vs Realistic mode.")
maqueen.set_headlights(maqueen.BOTH, 1)

try:
    for side in range(4):
        display.show(str(side + 1))
        maqueen.set_all_rgb(0, 200, 120)
        print("Side %d: forward (heading=%d deg)" % (side + 1, compass.heading()))
        maqueen.set_motor_speed(160, 160)
        sleep(1300)

        # Turn 90 degrees right (clockwise)
        maqueen.set_all_rgb(255, 160, 0)
        maqueen.set_motor_speed(160, -160)
        sleep(309)

        maqueen.motor_stop()
        sleep(120)

    display.show(Image.YES)
    maqueen.set_all_rgb(0, 120, 255)
    print("Square complete! Final heading =", compass.heading(), "deg")
finally:
    maqueen.motor_stop()
    maqueen.set_headlights(maqueen.BOTH, 0)
`,
      },
    ],
  },
  {
    id: 'read-line-sensors',
    number: 8,
    title: '8. Read Both Line-Tracking Sensors (P13 & P14)',
    category: 'sensors',
    description: 'Drives along the Straight Line-Following Track while logging live P13 (Left) and P14 (Right) optical reflectance bits until reaching the finish T-bar.',
    goal: 'Observe Maqueen Lite line-sensor polarity (0 = black line, 1 = white floor) and detect the end of a straight track.',
    hardware: ['Left IR Line Sensor (P13)', 'Right IR Line Sensor (P14)', 'Headlights (P8/P12)', 'Motors'],
    expectedBehavior: 'Starts with both sensors on black (0, 0), drives straight along the 94 cm line, crosses the finish bar onto white (1, 1), and stops automatically.',
    observe: 'Watch the two circular sensor spots under the robot nose turn amber on black tape (0) and sky-blue on white floor (1).',
    recommendedArenaId: 'straight-line-track',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Reading P13 (Left) and P14 (Right) along Straight Line Track...")
print("Polarity: 0 = black tape, 1 = white floor")

try:
    maqueen.set_motor_speed(160, 160)
    while True:
        l, r = maqueen.read_line_sensors()
        maqueen.set_headlights(maqueen.LEFT, 1 if l == 0 else 0)
        maqueen.set_headlights(maqueen.RIGHT, 1 if r == 0 else 0)
        print("Line sensors -> L=%d R=%d" % (l, r))

        if l == 1 and r == 1:
            print("End of black line detected! Stopping.")
            display.show(Image.YES)
            maqueen.set_all_rgb(0, 255, 120)
            break
        sleep(120)
finally:
    maqueen.motor_stop()
    maqueen.set_headlights(maqueen.BOTH, 0)
`,
      },
    ],
  },
  {
    id: 'black-line-follower',
    number: 9,
    title: '9. Autonomous Black Line Follower',
    category: 'autonomous',
    description: 'Autonomous closed-loop line following using live P13/P14 floor reflectance on the Curved Line-Following Track.',
    goal: 'Build a real closed-loop controller that continuously corrects steering left and right to stay locked onto curved black tape.',
    hardware: ['Line Sensors (P13/P14)', 'Motors (0x10)', 'Headlights (P8/P12)', '4× RGB (P15)'],
    expectedBehavior: 'Smoothly follows the 22 mm matte-black oval loop indefinitely with 0 wall hits, illuminating the left/right headlight on each turn correction.',
    observe: 'Try painting your own detour curve with the Tape tool while the robot is running, or switch to the Charts tab to watch P13/P14 trigger traces!',
    recommendedArenaId: 'curved-line-track',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

# Maqueen Lite 4.2 polarity: 0 = black tape, 1 = white floor
print("Autonomous Line Follower started on Curved Line Track!")
display.show(Image.ARROW_E)
last_turn = 0  # -1 = left, +1 = right

try:
    while True:
        left, right = maqueen.read_line_sensors()

        if left == 0 and right == 0:
            # Both sensors centered on the black line -> drive straight
            maqueen.set_motor_speed(145, 145)
            maqueen.set_headlights(maqueen.BOTH, 1)
            maqueen.set_all_rgb(0, 220, 100)
        elif left == 0 and right == 1:
            # Drifted right -> steer left back onto line
            last_turn = -1
            maqueen.set_motor_speed(35, 150)
            maqueen.set_headlights(maqueen.LEFT, 1)
            maqueen.set_headlights(maqueen.RIGHT, 0)
            maqueen.set_all_rgb(0, 140, 255)
        elif left == 1 and right == 0:
            # Drifted left -> steer right back onto line
            last_turn = 1
            maqueen.set_motor_speed(150, 35)
            maqueen.set_headlights(maqueen.LEFT, 0)
            maqueen.set_headlights(maqueen.RIGHT, 1)
            maqueen.set_all_rgb(255, 140, 0)
        else:
            # Both on white -> recover smoothly toward last seen side
            if last_turn < 0:
                maqueen.set_motor_speed(-70, 110)
            else:
                maqueen.set_motor_speed(110, -70)
            maqueen.set_all_rgb(255, 40, 40)

        sleep(15)
finally:
    maqueen.motor_stop()
    maqueen.set_headlights(maqueen.BOTH, 0)
    maqueen.clear_rgb()
`,
      },
    ],
  },
  {
    id: 'measure-ultrasonic',
    number: 10,
    title: '10. Measure Ultrasonic Distance (HC-SR04)',
    category: 'sensors',
    description: 'Uses the HC-SR04 transducer (P1 TRIG / P2 ECHO) to measure distance to Block A and stop precisely 10 cm in front of it.',
    goal: 'Learn how HC-SR04 echo pulse width converts to centimeters (58.3 µs/cm) and use live distance readings to brake before a collision.',
    hardware: ['HC-SR04 Ultrasonic (P1/P2)', 'Motors (0x10)', 'RGB Proximity Indicator'],
    expectedBehavior: 'Measures ~24.8 cm to Block A at start, creeps forward changing RGB from green → amber → red, and brakes cleanly at ≤ 10 cm with 0 collisions.',
    observe: 'Watch the translucent ±15° sound cone and floating distance pill shrink smoothly as the robot approaches Block A.',
    recommendedArenaId: 'obstacle-course',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("HC-SR04 Distance Measurement: approaching Block A and stopping at 10 cm...")

try:
    while True:
        dist = maqueen.read_ultrasonic_distance()
        print("Ultrasonic distance: %s cm" % str(dist))

        if dist < 0:
            maqueen.set_all_rgb(100, 100, 100)
            maqueen.motor_stop()
            break
        elif dist <= 10.0:
            maqueen.motor_stop()
            maqueen.set_all_rgb(255, 30, 30)
            display.show(Image.YES)
            maqueen.play_buzzer(980, 120)
            print("Stopped safely at %.1f cm!" % dist)
            break
        elif dist <= 18.0:
            maqueen.set_all_rgb(255, 160, 0)
            maqueen.set_motor_speed(80, 80)
        else:
            maqueen.set_all_rgb(0, 220, 120)
            maqueen.set_motor_speed(130, 130)

        sleep(80)
finally:
    maqueen.motor_stop()
`,
      },
    ],
  },
  {
    id: 'ultrasonic-obstacle-avoidance',
    number: 11,
    title: '11. Autonomous Obstacle Avoidance',
    category: 'autonomous',
    description: 'Uses the live ±15° HC-SR04 ultrasonic cone on P1/P2 to detect blocks, pillars, and walls and steer around them automatically.',
    goal: 'Combine continuous ultrasonic sensing, buzzer alerts, reversing, and turning into a reactive obstacle-avoidance robot.',
    hardware: ['HC-SR04 Ultrasonic (P1/P2)', 'Motors (0x10)', 'P0 Buzzer', 'RGB LEDs'],
    expectedBehavior: 'Drives forward until an obstacle enters < 24 cm, beeps, flashes red, backs up briefly, turns away, and continues exploring with 0 hits.',
    observe: 'Try dropping a new + Block or dragging Pillar 1 right in front of the robot while it is running to watch it react live!',
    recommendedArenaId: 'obstacle-course',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Autonomous Obstacle Avoidance started! Watching HC-SR04 (P1/P2)...")
turn_dir = 1

try:
    while True:
        dist = maqueen.read_ultrasonic_distance()

        if dist > 0 and dist < 24:
            print("Obstacle at %.1f cm! Backing up and steering..." % dist)
            display.show(Image.NO)
            maqueen.set_all_rgb(255, 40, 0)
            maqueen.play_buzzer(780, 90)

            # Brief reverse + smooth turn away from obstacle
            maqueen.set_motor_speed(-120, -120)
            sleep(240)
            if turn_dir > 0:
                maqueen.set_motor_speed(150, -150)
            else:
                maqueen.set_motor_speed(-150, 150)
            sleep(340)
            turn_dir = -turn_dir
        else:
            display.show(Image.HAPPY)
            maqueen.set_headlights(maqueen.BOTH, 1)
            maqueen.set_all_rgb(0, 220, 120)
            maqueen.set_motor_speed(165, 165)

        sleep(40)
finally:
    maqueen.motor_stop()
    maqueen.set_headlights(maqueen.BOTH, 0)
    maqueen.clear_rgb()
`,
      },
    ],
  },
  {
    id: 'ir-remote-control',
    number: 12,
    title: '12. NEC IR Remote Control (P16)',
    category: 'sensors',
    description: 'Decodes real 32-bit NEC IR pulse trains on P16! Switch to "IR & Config" on the right and drive the robot live around the Arena.',
    goal: 'Decode raw active-low 38 kHz NEC infrared frames using machine.time_pulse_us() and map remote keys to driving maneuvers.',
    hardware: ['NEC IR Receiver (P16)', 'Virtual 21-Key IR Remote', 'Motors (0x10)', 'RGB & Headlights'],
    expectedBehavior: 'Waits for NEC remote presses: ▲ forward, ▼ reverse, |< left turn, >| right turn, >|| or PWR stop.',
    observe: 'Open the IR & Config tab on the right while running and steer your robot around the Open Practice Area or Maze using the remote buttons!',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

display.show(Image.TARGET)
print("Open the 'IR & Config' tab on the right and press buttons on the IR Remote!")

try:
    while True:
        code = maqueen.read_ir(timeout_ms=250)
        if code is None:
            continue

        print("Decoded NEC IR code: 0x%02X (%d)" % (code, code))
        if code == maqueen.IR_UP or code == maqueen.IR_2:
            display.show(Image.ARROW_N)
            maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 180)
            maqueen.set_all_rgb(0, 255, 80)
        elif code == maqueen.IR_DOWN or code == maqueen.IR_8:
            display.show(Image.ARROW_S)
            maqueen.motor_run(maqueen.BOTH, maqueen.BACKWARD, 150)
            maqueen.set_all_rgb(255, 140, 0)
        elif code == maqueen.IR_PREV or code == maqueen.IR_4:
            display.show(Image.ARROW_W)
            maqueen.set_motor_speed(40, 180)
            maqueen.set_headlights(maqueen.LEFT, 1)
            maqueen.set_headlights(maqueen.RIGHT, 0)
        elif code == maqueen.IR_NEXT or code == maqueen.IR_6:
            display.show(Image.ARROW_E)
            maqueen.set_motor_speed(180, 40)
            maqueen.set_headlights(maqueen.LEFT, 0)
            maqueen.set_headlights(maqueen.RIGHT, 1)
        elif code == maqueen.IR_PLAY or code == maqueen.IR_5 or code == maqueen.IR_POWER:
            display.show(Image.SQUARE_SMALL)
            maqueen.motor_stop()
            maqueen.set_headlights(maqueen.BOTH, 0)
            maqueen.set_all_rgb(255, 0, 0)
        else:
            maqueen.play_buzzer(1000, 80)
finally:
    maqueen.motor_stop()
    maqueen.clear_rgb()
`,
      },
    ],
  },
  {
    id: 'servo-sweep',
    number: 13,
    title: '13. Servo Sweep (S1 & S2)',
    category: 'outputs',
    description: 'Sweeps Servo S1 (I2C 0x10 reg 0x14) smoothly between 0° and 180° — enable Servo S2 in "IR & Config" to sweep both!',
    goal: 'Command angular servo positions (0°–180°) via the Maqueen I2C coprocessor for grippers, sensor turrets, or arms.',
    hardware: ['Servo S1 (I2C 0x10 reg 0x14)', 'Optional Servo S2 (reg 0x15)', '5×5 LED Matrix'],
    expectedBehavior: 'Sweeps Servo S1 smoothly from 0° to 180° and back to 90° center.',
    observe: 'Watch both the Servo S1 dial on the Hardware Dashboard AND the animated blue servo arm on the robot chassis in the 2D Arena.',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Sweeping Servo S1 (0x14) from 0 deg to 180 deg and back...")
try:
    for angle in range(0, 181, 30):
        maqueen.set_servo_angle(maqueen.S1, angle)
        display.show(Image.ARROW_E)
        print("Servo S1 -> %d deg" % angle)
        sleep(120)
    for angle in range(180, -1, -30):
        maqueen.set_servo_angle(maqueen.S1, angle)
        display.show(Image.ARROW_W)
        print("Servo S1 -> %d deg" % angle)
        sleep(120)
    display.show(Image.YES)
    print("Servo sweep complete!")
finally:
    maqueen.set_servo_angle(maqueen.S1, 90)
`,
      },
    ],
  },
  {
    id: 'maze-wall-navigator',
    number: 14,
    title: '14. Autonomous Corridor Maze Mission',
    category: 'autonomous',
    description: 'Combines HC-SR04 wall sensing, P13/P14 goal-ring detection, differential steering, RGB indicators, and music into a full autonomous mission!',
    goal: 'Complete a multi-sensor autonomous mission navigating all 4 corridors of the S-shaped Maze and celebrating on the finish pad.',
    hardware: ['HC-SR04 Ultrasonic (P1/P2)', 'Line Sensors (P13/P14)', 'Motors (0x10)', 'RGB & Headlights', 'V2 Speaker'],
    expectedBehavior: 'Detects each maze wall at < 9.5 cm, turns cleanly around all 4 corners with 0 hits, stops on the matte-black goal ring, flashes green, and plays POWER_UP.',
    observe: 'Try running at 2× or 4× speed, then check the Charts tab to see the sawtooth ultrasonic distance drops before each turn!',
    recommendedArenaId: 'maze',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen
import music

print("Maze Navigator started! Driving toward the bottom-right goal ring...")
display.show(Image.ARROW_E)
turns = 0

try:
    while True:
        l, r = maqueen.read_line_sensors()
        if l == 0 or r == 0:
            # Reached the matte-black goal ring!
            maqueen.motor_stop()
            maqueen.set_all_rgb(0, 255, 120)
            display.show(Image.HAPPY)
            print("Goal ring detected at t=%d ms!" % running_time())
            music.play(music.POWER_UP)
            break

        dist = maqueen.read_ultrasonic_distance()
        if dist > 0 and dist < 9.5:
            turns += 1
            print("Wall at %.1f cm -> turning %s (#%d)" % (dist, "RIGHT" if turns <= 2 else "LEFT", turns))
            maqueen.set_all_rgb(255, 140, 0)
            maqueen.motor_stop()
            sleep(60)
            if turns <= 2:
                maqueen.set_motor_speed(160, -160)
            else:
                maqueen.set_motor_speed(-160, 160)
            sleep(309)
            maqueen.motor_stop()
            sleep(60)
        else:
            maqueen.set_headlights(maqueen.BOTH, 1)
            maqueen.set_all_rgb(0, 150, 255)
            maqueen.set_motor_speed(170, 170)

        sleep(30)
finally:
    maqueen.motor_stop()
    maqueen.set_headlights(maqueen.BOTH, 0)
`,
      },
    ],
  },
  {
    id: 'custom-library-demo',
    number: 15,
    title: '15. Multi-File Custom Library (my_effects.py)',
    category: 'basics',
    description: 'Demonstrates how students can write their own reusable Python helper module (my_effects.py) and import it from main.py.',
    goal: 'Learn modular Python software engineering by separating reusable helper functions into a second .py tab and exporting everything together to .hex.',
    hardware: ['Multi-File Virtual Filesystem', '5×5 LED Matrix', 'Buttons A & B', 'V2 Speaker'],
    expectedBehavior: 'Imports my_effects.py cleanly, pulses a heartbeat icon, and runs custom celebrate() animations when Button A or B is pressed.',
    observe: 'Switch between the main.py and my_effects.py tabs above the editor — and try Single-Stepping into my_effects.heartbeat()!',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import my_effects

print("Running multi-file project using my_effects.py!")

for _ in range(2):
    my_effects.heartbeat(times=1)
    if button_a.was_pressed():
        my_effects.celebrate("A")
    elif button_b.was_pressed():
        my_effects.celebrate("B")
    sleep(50)

print("Multi-file library demo finished!")
`,
      },
      {
        name: 'my_effects.py',
        content: `from microbit import display, Image, sleep
import music

def heartbeat(times=1):
    for _ in range(times):
        display.show(Image.HEART)
        sleep(200)
        display.show(Image.HEART_SMALL)
        sleep(200)

def celebrate(label):
    print("Celebrating:", label)
    music.play(music.JUMP_UP, wait=False)
    display.scroll("HI " + label, delay=100)
`,
      },
    ],
  },
  {
    id: 'maqueen-hardware-showcase',
    number: 16,
    title: '16. Maqueen Full Hardware Showcase',
    category: 'outputs',
    description: 'All-in-one check of motors, headlights, 4× RGB underglow, P0 buzzer, servo S1, line sensors, and HC-SR04 ultrasonic.',
    goal: 'Verify every standard Maqueen Lite 4.2 peripheral in a single comprehensive diagnostic program.',
    hardware: ['Motors (0x10)', 'Headlights (P8/P12)', '4× RGB (P15)', 'P0 Buzzer', 'Servo S1', 'Line Sensors', 'HC-SR04'],
    expectedBehavior: 'Reads firmware "V4.2", lights headlights and 4 RGB colors, beeps P0 buzzer, sweeps Servo S1, drives & spins, then logs live sensor values.',
    observe: 'Watch every gauge on the Maqueen Lite 4.2 Dashboard come alive simultaneously, and try unplugging HC-SR04 live in IR & Config!',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Maqueen firmware:", maqueen.read_version())
display.show(Image.HAPPY)

try:
    maqueen.set_headlights(maqueen.BOTH, 1)
    maqueen.set_rgb_lights(0, 255, 0, 0)
    maqueen.set_rgb_lights(1, 0, 255, 0)
    maqueen.set_rgb_lights(2, 0, 128, 255)
    maqueen.set_rgb_lights(3, 255, 0, 200)

    maqueen.play_buzzer(880, 180)
    maqueen.play_buzzer(1175, 180)

    maqueen.set_servo_angle(maqueen.S1, 30)
    maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 180)
    sleep(700)

    maqueen.set_servo_angle(maqueen.S1, 150)
    maqueen.set_motor_speed(160, -160)
    sleep(600)

    maqueen.motor_stop()
    maqueen.set_servo_angle(maqueen.S1, 90)

    print("Monitoring live Line Sensors (P13/P14) and HC-SR04 Ultrasonic...")
    while True:
        l, r = maqueen.read_line_sensors()
        dist = maqueen.read_ultrasonic_distance()
        print("Line=(L:%d, R:%d)  Ultrasonic=%s cm" % (l, r, str(dist)))
        maqueen.set_headlights(maqueen.LEFT, 1 if l == 0 else 0)
        maqueen.set_headlights(maqueen.RIGHT, 1 if r == 0 else 0)
        sleep(350)
finally:
    maqueen.motor_stop()
    maqueen.clear_rgb()
    maqueen.set_headlights(maqueen.BOTH, 0)
    print("Safe shutdown complete.")
`,
      },
    ],
  },
  {
    id: 'infinite-loop-safety',
    number: 17,
    title: '17. Infinite Loop Safety & Live Stop Test',
    category: 'basics',
    description: 'Runs a tight while True loop with zero sleep() calls to prove the browser never freezes and Pause/Stop responds immediately.',
    goal: 'Verify that isolated Web Worker execution + loop instrumentation keeps the UI responsive and runs finally cleanup blocks even on runaway code.',
    hardware: ['Web Worker + SharedArrayBuffer', '5×5 LED Matrix', 'Virtual Clock'],
    expectedBehavior: 'Counts rapidly in a tight loop without freezing clicks or typing; clicking Stop immediately executes the finally block.',
    observe: 'Click Pause, Step, or Stop at any moment and verify the Console immediately prints "Cleanly stopped at ticks = ...".',
    recommendedArenaId: 'open-practice',
    files: [
      {
        name: 'main.py',
        content: `from microbit import *

display.show(Image.YES)
print("Entering tight infinite loop (no sleep). Click Pause, Step, or Stop anytime!")

ticks = 0
try:
    while True:
        ticks += 1
        if ticks % 5000 == 0:
            print("Still alive, ticks =", ticks, "sim_ms =", running_time())
finally:
    print("Cleanly stopped at ticks =", ticks)
`,
      },
    ],
  },
];

/** Backwards-compatible alias used across store & tests. */
export const PHASE1_STARTER_PROJECTS = GUIDED_MISSIONS;
