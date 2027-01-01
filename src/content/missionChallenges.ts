import type { MissionGoalSpec } from '../sim/missions/MissionVerifier';
import type { ProjectFile } from '../sim/runtime/RuntimeProtocol';

export interface MissionChallengeDefinition {
  missionId: string;
  challengePrompt: string;
  challengeFiles: ProjectFile[];
  hints: [string, string, string];
  goals: MissionGoalSpec[];
  /** True when full verification requires clicking virtual buttons/IR during the run. */
  interactiveInputRequired?: boolean;
}

export const MISSION_CHALLENGES: Record<string, MissionChallengeDefinition> = {
  'microbit-buttons-music': {
    missionId: 'microbit-buttons-music',
    challengePrompt:
      'Show a startup icon on the 5×5 LEDs, react when Button A, Button B, or the Gold Touch Logo is pressed, and play a sound on the V2 Speaker.',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import music

# TODO 1: Show Image.HAPPY on the 5x5 LED matrix at startup
print("micro:bit V2 Challenge! Fill in the TODOs and press A, B, or the gold logo.")

while True:
    # TODO 2: When button_a.was_pressed(), show Image.HEART and play music.BA_DING
    # TODO 3: When button_b.was_pressed() or pin_logo.is_touched(), show another icon & play a tone
    sleep(20)
`,
      },
    ],
    hints: [
      'Use display.show(...) to light up built-in icons on the 5×5 LED matrix, and check buttons inside the while True: loop.',
      'Use button_a.was_pressed(), button_b.was_pressed(), or pin_logo.is_touched() together with music.play(music.BA_DING) or music.pitch(880, 120).',
      'Example inside while True:\n    if button_a.was_pressed():\n        display.show(Image.HEART)\n        music.play(music.BA_DING, wait=False)',
    ],
    interactiveInputRequired: true,
    goals: [
      {
        id: 'mb-led',
        label: 'Show an icon on the 5×5 LED matrix',
        check: (acc) => acc.ledDisplayEverOn,
      },
      {
        id: 'mb-input',
        label: 'Press Button A, Button B, or the Gold Touch Logo',
        check: (acc) => acc.buttonOrLogoEverPressed,
      },
      {
        id: 'mb-sound',
        label: 'Play a tone or melody on the V2 Speaker',
        check: (acc) => acc.v2SpeakerEverPlayed,
      },
    ],
  },

  'front-headlights': {
    missionId: 'front-headlights',
    challengePrompt:
      'Blink the Left (P8) and Right (P12) front red headlights independently like turn signals, then switch both OFF cleanly.',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Headlights Challenge: blink Left (P8), then Right (P12), then turn both OFF!")

try:
    for cycle in range(2):
        # TODO 1: Turn LEFT headlight ON and RIGHT headlight OFF, then sleep(300)
        sleep(100)

        # TODO 2: Turn LEFT headlight OFF and RIGHT headlight ON, then sleep(300)
        sleep(100)
finally:
    # TODO 3: Turn BOTH headlights OFF cleanly
    pass
`,
      },
    ],
    hints: [
      'Maqueen’s Left red LED connects to pin P8 and its Right red LED connects to pin P12. Turn one ON (1) while the other is OFF (0).',
      'Call maqueen.set_headlights(maqueen.LEFT, 1) and maqueen.set_headlights(maqueen.RIGHT, 1) — or use raw pin8.write_digital(1) & pin12.write_digital(1).',
      'Inside the loop:\n    maqueen.set_headlights(maqueen.LEFT, 1)\n    maqueen.set_headlights(maqueen.RIGHT, 0)\n    sleep(300)\nAnd in finally:\n    maqueen.set_headlights(maqueen.BOTH, 0)',
    ],
    goals: [
      {
        id: 'hl-left',
        label: 'Turn Left front headlight (P8) ON',
        check: (acc) => acc.headlightLeftEverOn,
      },
      {
        id: 'hl-right',
        label: 'Turn Right front headlight (P12) ON',
        check: (acc) => acc.headlightRightEverOn,
      },
      {
        id: 'hl-off',
        label: 'Turn both headlights OFF cleanly at the end',
        check: (acc) => acc.headlightBothOffAfterOn,
      },
    ],
  },

  'rgb-underglow-lights': {
    missionId: 'rgb-underglow-lights',
    challengePrompt:
      'Light all four WS2812B RGB underglow LEDs (indices 0–3 on P15) in different colors, animate at least one color change, and clear them cleanly.',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("RGB Underglow Challenge: light all 4 LEDs (0-3), animate colors, then clear!")

try:
    # TODO 1: Set each of the 4 RGB LEDs (indices 0, 1, 2, 3) to a bright (r, g, b) color
    # TODO 2: Wait briefly with sleep(250), then change the colors to a second pattern
    sleep(200)
finally:
    # TODO 3: Clear all RGB underglow LEDs cleanly
    pass
`,
      },
    ],
    hints: [
      'The 4 underglow LEDs are numbered 0, 1, 2, and 3. Each takes Red, Green, and Blue values from 0 to 255.',
      'Use maqueen.set_rgb_lights(index, r, g, b) for individual LEDs, maqueen.set_all_rgb(r, g, b) for all 4, and maqueen.clear_rgb() in finally.',
      'Example:\n    maqueen.set_rgb_lights(0, 255, 0, 0)\n    maqueen.set_rgb_lights(1, 0, 255, 0)\n    maqueen.set_rgb_lights(2, 0, 120, 255)\n    maqueen.set_rgb_lights(3, 255, 180, 0)\n    sleep(250)\n    maqueen.set_all_rgb(0, 200, 200)',
    ],
    goals: [
      {
        id: 'rgb-all4',
        label: 'Light all 4 RGB underglow LEDs (indices 0–3)',
        check: (acc) => acc.rgbIndicesEverLit.size >= 4,
      },
      {
        id: 'rgb-animate',
        label: 'Change RGB colors across at least 2 animation steps',
        check: (acc) => acc.distinctRgbStates.size >= 2,
      },
      {
        id: 'rgb-clear',
        label: 'Clear all RGB LEDs cleanly at the end',
        check: (acc) => acc.rgbClearedAfterLit,
      },
    ],
  },

  'buzzer-and-speaker': {
    missionId: 'buzzer-and-speaker',
    challengePrompt:
      'Play at least 3 different notes on the Maqueen P0 passive buzzer, then play a built-in melody on the BBC micro:bit V2 speaker.',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen
import music

notes = [262, 330, 392, 523]
print("Audio Challenge: play a scale on Maqueen P0 buzzer, then play a V2 speaker melody!")

try:
    # TODO 1: Loop through 'notes' and play each frequency on the Maqueen P0 buzzer
    sleep(100)

    # TODO 2: Play a built-in melody (such as music.BA_DING) on the micro:bit V2 speaker
finally:
    maqueen.stop_buzzer()
`,
      },
    ],
    hints: [
      'The Maqueen passive buzzer on P0 plays single frequencies in Hertz (Hz), while the micro:bit music module plays melodies through the V2 speaker.',
      'Use maqueen.play_buzzer(hz, 140) inside a for loop, then call music.play(music.BA_DING).',
      'Example:\n    for hz in notes:\n        maqueen.play_buzzer(hz, 140)\n        sleep(30)\n    music.play(music.BA_DING)',
    ],
    goals: [
      {
        id: 'aud-buzzer',
        label: 'Play ≥ 3 distinct tones on the Maqueen P0 buzzer',
        check: (acc) => acc.buzzerDistinctFreqs.size >= 3,
      },
      {
        id: 'aud-v2',
        label: 'Play a melody or tone on the micro:bit V2 speaker',
        check: (acc) => acc.v2SpeakerEverPlayed,
      },
      {
        id: 'aud-stop',
        label: 'Stop the P0 buzzer cleanly when finished',
        check: (acc) => acc.buzzerStoppedAfterOn,
      },
    ],
  },

  'motors-forward-backward': {
    missionId: 'motors-forward-backward',
    challengePrompt:
      'Drive Maqueen forward at least 15 cm, pause briefly, reverse backward, and stop both motors cleanly.',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Motors Challenge: drive forward >= 15 cm, reverse backward, and stop cleanly!")

try:
    # TODO 1: Drive BOTH motors FORWARD (speed ~160) for ~700 ms
    sleep(100)

    # TODO 2: Stop briefly, then drive BOTH motors BACKWARD for ~700 ms

    # TODO 3: Stop both motors cleanly
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'Forward and backward are controlled by direction constants (maqueen.FORWARD / maqueen.BACKWARD) or positive/negative signed speeds.',
      'Use maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 160) followed by sleep(700), then maqueen.BACKWARD, then maqueen.motor_stop().',
      'Example:\n    maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 160)\n    sleep(700)\n    maqueen.motor_run(maqueen.BOTH, maqueen.BACKWARD, 160)\n    sleep(700)\n    maqueen.motor_stop()',
    ],
    goals: [
      {
        id: 'mot-fwd',
        label: 'Drive forward at least 15 cm',
        check: (acc) => acc.motorsEverForward && acc.maxDistanceMm >= 150,
      },
      {
        id: 'mot-rev',
        label: 'Reverse both motors backward',
        check: (acc) => acc.motorsEverBackward,
      },
      {
        id: 'mot-stop',
        label: 'Stop both motors cleanly',
        check: (acc) => acc.motorsStoppedAfterMove,
      },
    ],
  },

  'raw-i2c-motors': {
    missionId: 'raw-i2c-motors',
    challengePrompt:
      'Drive the Left and Right motors at DIFFERENT speeds using raw micro:bit i2c.write(0x10, ...) packets (no maqueen.py!), steering a gentle curve, then stop both.',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *

# No maqueen.py import! Talk straight to Maqueen's I2C 0x10 coprocessor.
i2c.init()
print("Raw I2C Challenge: write directly to address 0x10 (reg 0x00=Left, 0x02=Right)!")

try:
    # TODO 1: Send bytearray([0, 0, 50]) to I2C 0x10 to run Left motor forward at PWM 50
    # TODO 2: Send bytearray([2, 0, 20]) to I2C 0x10 to run Right motor slower (PWM 20)
    sleep(800)
finally:
    # TODO 3: Stop both motors by writing PWM 0 to registers 0 and 2
    i2c.write(0x10, bytearray([0, 0, 0]))
    i2c.write(0x10, bytearray([2, 0, 0]))
`,
      },
    ],
    hints: [
      'Maqueen’s I2C motor packet has 3 bytes: [motor_register, direction, pwm_speed]. Register 0 is Left, Register 2 is Right; direction 0 is forward.',
      'Call i2c.write(0x10, bytearray([0, 0, 50])) for Left and i2c.write(0x10, bytearray([2, 0, 20])) for Right before sleep(800).',
      'Inside try:\n    i2c.write(0x10, bytearray([0, 0, 50]))\n    i2c.write(0x10, bytearray([2, 0, 20]))\n    sleep(800)',
    ],
    goals: [
      {
        id: 'i2c-both',
        label: 'Write non-zero PWM to both Left (0x00) and Right (0x02) on I2C 0x10',
        check: (acc) => acc.i2cMotorLeftWritten && acc.i2cMotorRightWritten,
      },
      {
        id: 'i2c-diff',
        label: 'Use different Left vs. Right speeds to steer a curve',
        check: (acc) => acc.differentialSpeedSeen,
      },
      {
        id: 'i2c-stop',
        label: 'Stop both motors cleanly in finally',
        check: (acc) => acc.motorsStoppedAfterMove,
      },
    ],
  },

  'square-drive-pattern': {
    missionId: 'square-drive-pattern',
    challengePrompt:
      'Drive Maqueen in a 4-sided square (4 forward legs + four ~90° turns) and stop cleanly at the end!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

# Tip: In Ideal Mode at PWM=160, a 90 deg spot turn takes ~309 ms.
print("Square Drive Challenge: complete 4 straight sides and four 90-degree turns!")

try:
    for side in range(4):
        display.show(str(side + 1))
        # TODO 1: Drive straight forward (~1000-1300 ms)

        # TODO 2: Turn 90 degrees right using opposite wheel speeds (e.g. 160, -160)

        maqueen.motor_stop()
        sleep(100)
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'A square repeats the same two actions 4 times: drive straight for a side, then spin 90° in place.',
      'Use maqueen.set_motor_speed(160, 160) with sleep(1200) for a side, and maqueen.set_motor_speed(160, -160) with sleep(309) for a 90° right turn.',
      'Inside for side in range(4):\n    maqueen.set_motor_speed(160, 160)\n    sleep(1200)\n    maqueen.set_motor_speed(160, -160)\n    sleep(309)',
    ],
    goals: [
      {
        id: 'sq-dist',
        label: 'Drive forward legs totaling ≥ 60 cm',
        check: (acc) => acc.maxDistanceMm >= 600,
      },
      {
        id: 'sq-turn',
        label: 'Complete 4 turns totaling ≥ 300° of rotation',
        check: (acc) => acc.cumulativeTurnDeg >= 300,
      },
      {
        id: 'sq-stop',
        label: 'Stop cleanly with zero wall collisions',
        check: (acc) => acc.motorsStoppedAfterMove && !acc.hadWallOrObstacleCollision,
      },
    ],
  },

  'read-line-sensors': {
    missionId: 'read-line-sensors',
    challengePrompt:
      'Drive forward along the Straight Line Track reading P13 (Left) & P14 (Right), and automatically stop when both sensors cross onto white floor (1, 1).',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

# Polarity: 0 = black tape, 1 = white floor
print("Line Sensor Challenge: drive along the straight black tape and stop at the white end!")

try:
    # TODO 1: Start driving forward along the black line
    while True:
        # TODO 2: Read (l, r) from maqueen.read_line_sensors()
        # TODO 3: If l == 1 and r == 1, print a message and break out of the loop!
        sleep(100)
        break  # Remove this placeholder break once you add your sensor check!
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'The robot starts centered on the matte-black tape (L=0, R=0). Keep driving forward until BOTH sensors read 1 (white floor past the finish crossbar).',
      'Call l, r = maqueen.read_line_sensors() inside while True:, then check: if l == 1 and r == 1: break.',
      'Example:\n    maqueen.set_motor_speed(160, 160)\n    while True:\n        l, r = maqueen.read_line_sensors()\n        if l == 1 and r == 1:\n            break\n        sleep(80)',
    ],
    goals: [
      {
        id: 'ls-black',
        label: 'Detect the black tape (L=0, R=0) while driving',
        check: (acc) => acc.lineBothBlackSeen && acc.maxDistanceMm >= 200,
      },
      {
        id: 'ls-white',
        label: 'Cross the finish bar onto white floor (L=1, R=1)',
        check: (acc) => acc.lineBothWhiteAfterBlack,
      },
      {
        id: 'ls-stop',
        label: 'Stop cleanly at the end of the line',
        check: (acc) => acc.motorsStoppedAfterMove,
      },
    ],
  },

  'black-line-follower': {
    missionId: 'black-line-follower',
    challengePrompt:
      'Build a closed-loop line follower that steers left/right based on P13 & P14 to follow the Curved Line-Following Track for at least 45 cm with 0 collisions!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

# Polarity: 0 = black tape, 1 = white floor
print("Line Follower Challenge: stay locked onto the curved black oval track!")

try:
    while True:
        left, right = maqueen.read_line_sensors()

        # TODO 1: Both on black (0, 0) -> drive straight (e.g. 145, 145)
        # TODO 2: Only left on black (0, 1) -> steer left (slow left wheel, fast right wheel)
        # TODO 3: Only right on black (1, 0) -> steer right (fast left wheel, slow right wheel)
        sleep(20)
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'When Left reads 0 (black) and Right reads 1 (white), the robot has drifted to the right of the tape — slow down the Left wheel so it turns back left!',
      'Use an if / elif / else chain on left and right, calling maqueen.set_motor_speed(l_spd, r_spd) with sleep(15).',
      'Skeleton:\n    if left == 0 and right == 0:\n        maqueen.set_motor_speed(145, 145)\n    elif left == 0 and right == 1:\n        maqueen.set_motor_speed(35, 150)\n    elif left == 1 and right == 0:\n        maqueen.set_motor_speed(150, 35)',
    ],
    goals: [
      {
        id: 'lf-track',
        label: 'Track the black tape using P13/P14 steering corrections',
        check: (acc) => acc.lineAnyBlackSeen && acc.differentialSpeedSeen,
      },
      {
        id: 'lf-dist',
        label: 'Follow the curved track for ≥ 45 cm',
        check: (acc) => acc.maxDistanceMm >= 450,
      },
      {
        id: 'lf-safe',
        label: 'Complete without hitting any arena walls',
        check: (acc) => acc.maxDistanceMm >= 450 && !acc.hadWallOrObstacleCollision,
      },
    ],
  },

  'measure-ultrasonic': {
    missionId: 'measure-ultrasonic',
    challengePrompt:
      'Drive toward Block A while reading HC-SR04 ultrasonic distance, and brake cleanly within ≤ 12 cm in front of it without colliding!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Ultrasonic Braking Challenge: approach Block A and stop safely within <= 12 cm!")

try:
    while True:
        dist = maqueen.read_ultrasonic_distance()
        print("Distance:", dist, "cm")

        # TODO 1: If dist > 0 and dist <= 10.5, stop the motors and break!
        # TODO 2: Otherwise drive forward carefully toward Block A
        sleep(80)
        break  # Remove this placeholder break once your braking logic is ready!
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'Block A sits ~25 cm directly ahead of the start marker. Keep moving forward while dist > 10.5 cm, and stop immediately once dist <= 10.5 cm.',
      'Check if 0 < dist <= 10.5: call maqueen.motor_stop() and break. Otherwise call maqueen.set_motor_speed(110, 110).',
      'Example:\n    if dist > 0 and dist <= 10.5:\n        maqueen.motor_stop()\n        break\n    maqueen.set_motor_speed(110, 110)',
    ],
    goals: [
      {
        id: 'us-read',
        label: 'Read live HC-SR04 distance values',
        check: (acc) => acc.ultrasonicReadSeen,
      },
      {
        id: 'us-close',
        label: 'Approach within ≤ 12 cm of Block A',
        check: (acc) => acc.minUltrasonicReadCm <= 12.0 && acc.maxDistanceMm >= 80,
      },
      {
        id: 'us-brake',
        label: 'Stop cleanly with 0 collisions',
        check: (acc) =>
          acc.minUltrasonicReadCm <= 12.0 &&
          acc.motorsStoppedAfterMove &&
          !acc.hadWallOrObstacleCollision,
      },
    ],
  },

  'ultrasonic-obstacle-avoidance': {
    missionId: 'ultrasonic-obstacle-avoidance',
    challengePrompt:
      'Drive autonomously around the Obstacle Course: when HC-SR04 sees an obstacle closer than 24 cm, reverse/turn away and travel ≥ 35 cm with 0 collisions!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Obstacle Avoidance Challenge: detect blocks < 24 cm and steer around them!")

try:
    while True:
        dist = maqueen.read_ultrasonic_distance()

        # TODO 1: If dist > 0 and dist < 24, back up briefly and turn away
        # TODO 2: Otherwise drive forward cleanly
        sleep(40)
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'When an obstacle enters within 24 cm, backing up for ~220 ms before spinning gives your bumper extra clearance.',
      'Use maqueen.set_motor_speed(-120, -120) + sleep(220), then maqueen.set_motor_speed(150, -150) + sleep(320). When clear, drive forward at (160, 160).',
      'Skeleton:\n    if dist > 0 and dist < 24:\n        maqueen.set_motor_speed(-120, -120)\n        sleep(220)\n        maqueen.set_motor_speed(150, -150)\n        sleep(320)\n    else:\n        maqueen.set_motor_speed(160, 160)',
    ],
    goals: [
      {
        id: 'oa-detect',
        label: 'Detect an obstacle within < 26 cm via HC-SR04',
        check: (acc) => acc.ultrasonicReadSeen && acc.ultrasonicBelow26Seen,
      },
      {
        id: 'oa-steer',
        label: 'Steer away from the obstacle using differential speeds',
        check: (acc) => acc.differentialSpeedSeen,
      },
      {
        id: 'oa-drive',
        label: 'Navigate ≥ 35 cm with 0 collisions',
        check: (acc) => acc.maxDistanceMm >= 350 && !acc.hadWallOrObstacleCollision,
      },
    ],
  },

  'ir-remote-control': {
    missionId: 'ir-remote-control',
    challengePrompt:
      'Decode NEC IR remote presses on P16 (open "IR & Config" on the right!) and drive Maqueen forward, reverse, turn, or stop on command.',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

display.show(Image.TARGET)
print("IR Remote Challenge: press keys in 'IR & Config' to steer Maqueen!")

try:
    while True:
        code = maqueen.read_ir(timeout_ms=250)
        if code is None:
            continue

        print("Received IR code:", hex(code))
        # TODO 1: If code == maqueen.IR_UP, drive BOTH motors FORWARD
        # TODO 2: If code == maqueen.IR_DOWN, drive BACKWARD; if IR_PLAY/IR_POWER, stop!
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'maqueen.read_ir(timeout_ms=250) returns None if no button was pressed, or a numeric key constant like maqueen.IR_UP, IR_DOWN, IR_PREV, IR_NEXT, IR_PLAY.',
      'Compare code against maqueen.IR_UP, maqueen.IR_DOWN, maqueen.IR_PREV, maqueen.IR_NEXT, and maqueen.IR_PLAY to command motors.',
      'Example:\n    if code == maqueen.IR_UP:\n        maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 180)\n    elif code == maqueen.IR_PLAY:\n        maqueen.motor_stop()',
    ],
    interactiveInputRequired: true,
    goals: [
      {
        id: 'ir-decode',
        label: 'Receive & decode an NEC IR key press on P16',
        check: (acc) => acc.irCodeEverDecoded,
      },
      {
        id: 'ir-drive',
        label: 'Drive the motors in response to an IR remote button',
        check: (acc) => acc.motorMovedAfterIr,
      },
    ],
  },

  'servo-sweep': {
    missionId: 'servo-sweep',
    challengePrompt:
      'Sweep Servo S1 (I2C 0x10 reg 0x14) from a low angle (≤ 45°) up to a high angle (≥ 135°), then return cleanly to center (90°).',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Servo Sweep Challenge: sweep Servo S1 across 0-180 degrees and center at 90!")

try:
    # TODO 1: Sweep Servo S1 from 0 to 180 degrees in steps (e.g. range(0, 181, 30))
    # TODO 2: Sweep back down, sleeping ~120 ms per step
    sleep(100)
finally:
    # TODO 3: Return Servo S1 cleanly to 90 degrees
    pass
`,
      },
    ],
    hints: [
      'Servo S1 accepts angles from 0 to 180 degrees (90° is dead center).',
      'Call maqueen.set_servo_angle(maqueen.S1, angle) inside a for angle in range(0, 181, 30): loop with sleep(120).',
      'Example:\n    for angle in range(0, 181, 30):\n        maqueen.set_servo_angle(maqueen.S1, angle)\n        sleep(120)\nAnd in finally:\n    maqueen.set_servo_angle(maqueen.S1, 90)',
    ],
    goals: [
      {
        id: 'srv-low',
        label: 'Command Servo S1 to a low angle (≤ 45°)',
        check: (acc) => acc.servo1Moved && acc.servo1MinAngle <= 45,
      },
      {
        id: 'srv-high',
        label: 'Command Servo S1 to a high angle (≥ 135°)',
        check: (acc) => acc.servo1Moved && acc.servo1MaxAngle >= 135,
      },
      {
        id: 'srv-center',
        label: 'Return Servo S1 cleanly to center (~90°)',
        check: (acc) => acc.servo1ReturnedCenter,
      },
    ],
  },

  'maze-wall-navigator': {
    missionId: 'maze-wall-navigator',
    challengePrompt:
      'Navigate the S-shaped Corridor Maze using HC-SR04 wall detection to turn around corners with 0 hits, and stop on the bottom-right black goal ring!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen
import music

print("Corridor Maze Challenge: turn cleanly at each wall and stop on the black goal ring!")
turns = 0

try:
    while True:
        l, r = maqueen.read_line_sensors()
        # TODO 1: If l == 0 or r == 0, you reached the goal ring -> stop, celebrate, and break!

        dist = maqueen.read_ultrasonic_distance()
        # TODO 2: If dist > 0 and dist < 9.5, increment turns and spin 90 deg
        #         (first 2 corners turn RIGHT; corners 3 & 4 turn LEFT!)
        # TODO 3: Otherwise drive forward along the corridor
        sleep(30)
        break  # Remove this placeholder break once your maze loop is ready!
finally:
    maqueen.motor_stop()
`,
      },
    ],
    hints: [
      'The S-shaped maze has 4 corners: turn RIGHT (clockwise) at walls #1 and #2, then LEFT (counter-clockwise) at walls #3 and #4.',
      'A 90° spot turn at PWM 160 takes ~309 ms: (160, -160) for RIGHT and (-160, 160) for LEFT. Stop when l == 0 or r == 0 on the finish ring!',
      'Inside if dist > 0 and dist < 9.5:\n    turns += 1\n    maqueen.set_motor_speed(160, -160) if turns <= 2 else maqueen.set_motor_speed(-160, 160)\n    sleep(309)\n    maqueen.motor_stop()',
    ],
    goals: [
      {
        id: 'mz-turns',
        label: 'Detect walls and navigate around maze corners',
        check: (acc) => acc.ultrasonicReadSeen && acc.cumulativeTurnDeg >= 160,
      },
      {
        id: 'mz-dist',
        label: 'Travel ≥ 120 cm through the maze with 0 wall hits',
        check: (acc) => acc.maxDistanceMm >= 1200 && !acc.hadWallOrObstacleCollision,
      },
      {
        id: 'mz-goal',
        label: 'Reach the bottom-right black goal ring and stop cleanly',
        check: (acc) => acc.reachedMazeGoalRing && acc.motorsStoppedAfterMove,
      },
    ],
  },

  'custom-library-demo': {
    missionId: 'custom-library-demo',
    challengePrompt:
      'Complete the heartbeat() helper function inside the second tab (my_effects.py) and call it from main.py!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import my_effects

print("Multi-File Challenge: implement heartbeat() in my_effects.py and call it here!")

# TODO 1: Call my_effects.heartbeat(times=2) from your custom module!
sleep(100)
`,
      },
      {
        name: 'my_effects.py',
        content: `from microbit import display, Image, sleep

def heartbeat(times=1):
    # TODO 2: Loop 'times' times showing Image.HEART, sleep(200), Image.HEART_SMALL, sleep(200)
    pass
`,
      },
    ],
    hints: [
      'Click the "my_effects.py" tab above the code editor to edit your custom helper module, then switch back to main.py to call it.',
      'Inside my_effects.py, use display.show(Image.HEART) and display.show(Image.HEART_SMALL) with sleep(200) between them.',
      'In main.py:\n    my_effects.heartbeat(times=2)\nIn my_effects.py:\n    for _ in range(times):\n        display.show(Image.HEART)\n        sleep(200)\n        display.show(Image.HEART_SMALL)\n        sleep(200)',
    ],
    goals: [
      {
        id: 'mf-mod',
        label: 'Execute code imported from a second .py module tab',
        check: (acc) => acc.extraFileCount >= 1 && acc.seenSourceFiles.has('my_effects.py'),
      },
      {
        id: 'mf-anim',
        label: 'Display ≥ 2 distinct frames on the 5×5 LED matrix',
        check: (acc) => acc.distinctLedFrames.size >= 2,
      },
    ],
  },

  'maqueen-hardware-showcase': {
    missionId: 'maqueen-hardware-showcase',
    challengePrompt:
      'Coordinate all 5 Maqueen Lite subsystems in one program: headlights, 4× RGB LEDs, P0 buzzer, Servo S1, and motors!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *
import maqueen

print("Full Hardware Showcase Challenge! Firmware:", maqueen.read_version())
display.show(Image.HAPPY)

try:
    # TODO 1: Turn on BOTH headlights and light all 4 RGB underglow LEDs
    # TODO 2: Play a beep on the P0 buzzer and move Servo S1 to 30 deg then 150 deg
    # TODO 3: Drive forward briefly, spin, and stop cleanly
    sleep(200)
finally:
    maqueen.motor_stop()
    maqueen.clear_rgb()
    maqueen.set_headlights(maqueen.BOTH, 0)
`,
      },
    ],
    hints: [
      'Combine what you learned across outputs and motors: headlights, RGB underglow, P0 buzzer, Servo S1, and motor_run/set_motor_speed.',
      'Call set_headlights(BOTH, 1), set_all_rgb(...), play_buzzer(880, 150), set_servo_angle(S1, 30), and motor_run(BOTH, FORWARD, 160).',
      'Example:\n    maqueen.set_headlights(maqueen.BOTH, 1)\n    maqueen.set_all_rgb(0, 200, 255)\n    maqueen.play_buzzer(880, 150)\n    maqueen.set_servo_angle(maqueen.S1, 30)\n    maqueen.motor_run(maqueen.BOTH, maqueen.FORWARD, 160)\n    sleep(500)',
    ],
    goals: [
      {
        id: 'sh-lights',
        label: 'Activate headlights (P8/P12) & all 4 RGB LEDs (P15)',
        check: (acc) =>
          acc.headlightLeftEverOn &&
          acc.headlightRightEverOn &&
          acc.rgbIndicesEverLit.size >= 4,
      },
      {
        id: 'sh-sound-servo',
        label: 'Beep the P0 buzzer and move Servo S1',
        check: (acc) => acc.buzzerDistinctFreqs.size >= 1 && acc.servo1Moved,
      },
      {
        id: 'sh-drive',
        label: 'Drive the motors and shut down cleanly',
        check: (acc) => acc.motorsEverForward && acc.maxDistanceMm >= 80,
      },
    ],
  },

  'infinite-loop-safety': {
    missionId: 'infinite-loop-safety',
    challengePrompt:
      'Write a tight while True: counter loop that prints periodic heartbeats, then click Stop to verify your finally: cleanup message still runs!',
    challengeFiles: [
      {
        name: 'main.py',
        content: `from microbit import *

display.show(Image.YES)
ticks = 0

try:
    # TODO 1: Add a while True: loop incrementing ticks and printing every 5000 ticks
    print("Add your while True loop above, run it, then press Stop!")
finally:
    # TODO 2: Print a cleanup message showing the final ticks count
    pass
`,
      },
    ],
    hints: [
      'A tight while True: loop with no sleep() tests that the simulator’s Web Worker never freezes your browser.',
      'Inside while True:, write ticks += 1 and if ticks % 5000 == 0: print("ticks =", ticks). Put print("Stopped at", ticks) in finally:.',
      'Example:\n    while True:\n        ticks += 1\n        if ticks % 5000 == 0:\n            print("Still alive, ticks =", ticks)',
    ],
    goals: [
      {
        id: 'inf-run',
        label: 'Run a responsive loop outputting live heartbeat prints',
        check: (acc) => acc.ledDisplayEverOn && acc.stdoutCount >= 3,
      },
      {
        id: 'inf-stop',
        label: 'Press Stop cleanly and run finally: without errors',
        check: (acc) => acc.stoppedAfterRunning && acc.stdoutCount >= 3 && !acc.hadError,
      },
    ],
  },
};

export function getMissionChallenge(missionId: string | null): MissionChallengeDefinition | null {
  if (!missionId) return null;
  return MISSION_CHALLENGES[missionId] ?? null;
}

/**
 * Set of all built-in Challenge starter main.py contents so switching between
 * untouched Challenge scaffolds does not overwrite a student's Auto-Backup draft.
 */
export const BUILTIN_CHALLENGE_CODES: ReadonlySet<string> = new Set(
  Object.values(MISSION_CHALLENGES).flatMap((c) => c.challengeFiles.map((f) => f.content.trim()))
);
