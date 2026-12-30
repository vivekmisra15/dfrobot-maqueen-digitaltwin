import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import type { VirtualClock } from '../clock/VirtualClock';
import { charTo5x5Pixels } from '../hal/MicrobitFontAndImages';
import type { MicrobitV2Device } from '../hal/MicrobitV2Device';
import type { VirtualGPIOBus } from '../hal/VirtualGPIOBus';
import type { VirtualI2CBus } from '../hal/VirtualI2CBus';
import { instrumentPythonSource } from './instrumentPython';
import { BUILTIN_PY_MODULES } from './pyModules';
import type { HardwareEvent, ProjectFile } from './RuntimeProtocol';

export interface RunResult {
  completedNormally: boolean;
  stoppedByUser: boolean;
  errorMessage: string | null;
}

export interface MicroPythonRunnerCallbacks {
  onStdout: (line: string) => void;
  onStderr: (line: string) => void;
  onEvent: (
    category: HardwareEvent['category'],
    severity: HardwareEvent['severity'],
    message: string
  ) => void;
  onSourceLocation: (file: string, line: number) => void;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

/**
 * Loads an isolated upstream MicroPython WebAssembly VM per run,
 * mounts built-in micro:bit V2 libraries + all student project files into VFS,
 * instruments loops for instant Pause/Stop responsiveness, and bridges all
 * hardware calls cleanly into VirtualClock / VirtualGPIOBus / VirtualI2CBus / MicrobitV2Device.
 */
export class MicroPythonRunner {
  private readonly clock: VirtualClock;
  private readonly gpio: VirtualGPIOBus;
  private readonly i2c: VirtualI2CBus;
  private readonly microbit: MicrobitV2Device;
  private readonly callbacks: MicroPythonRunnerCallbacks;
  private readonly wasmUrl?: string;

  private activeFile: string | null = null;
  private activeLine: number | null = null;
  private runOutcome: { kind: 'ok' | 'stopped' | 'error'; detail: string } = {
    kind: 'ok',
    detail: '',
  };
  private flushStdoutFn: (() => void) | null = null;

  constructor(params: {
    clock: VirtualClock;
    gpio: VirtualGPIOBus;
    i2c: VirtualI2CBus;
    microbit: MicrobitV2Device;
    callbacks: MicroPythonRunnerCallbacks;
    wasmUrl?: string;
  }) {
    this.clock = params.clock;
    this.gpio = params.gpio;
    this.i2c = params.i2c;
    this.microbit = params.microbit;
    this.callbacks = params.callbacks;
    this.wasmUrl = params.wasmUrl;
  }

  public getSourceLocation(): { file?: string; line?: number } {
    return {
      file: this.activeFile ?? undefined,
      line: this.activeLine ?? undefined,
    };
  }

  private createHalBridge(): Record<string, unknown> {
    return {
      // ---- Virtual Clock & Statement/Loop Checkpoints ----
      set_run_outcome: (kind: 'ok' | 'stopped' | 'error', detail: string) => {
        this.runOutcome = { kind, detail };
      },
      line_tick: (file: string, line: number) => {
        this.activeFile = file;
        this.activeLine = line;
        this.callbacks.onSourceLocation(file, line);
        return this.clock.lineCheckpoint() === 'stop' ? 1 : 0;
      },
      loop_tick: (file: string, line: number) => {
        this.activeFile = file;
        this.activeLine = line;
        this.callbacks.onSourceLocation(file, line);
        return this.clock.loopCheckpoint() === 'stop' ? 1 : 0;
      },
      sleep_us: (us: number) => {
        this.flushStdoutFn?.();
        return this.clock.advanceUs(us) === 'stop' ? 1 : 0;
      },
      time_ms: () => this.clock.getTimeMs(),
      time_us: () => this.clock.getTimeUs(),

      // ---- Logging ----
      log_event: (
        category: HardwareEvent['category'],
        severity: HardwareEvent['severity'],
        message: string
      ) => {
        this.callbacks.onEvent(category, severity, message);
      },

      // ---- Display ----
      display_get_pixel: (x: number, y: number) => this.microbit.getPixel(x, y),
      display_set_pixel: (x: number, y: number, v: number) => {
        this.microbit.setPixel(x, y, v);
      },
      display_clear: () => this.microbit.clearDisplay(),
      display_on: (on: number) => this.microbit.setDisplayOn(on !== 0),
      display_is_on: () => (this.microbit.isDisplayOn() ? 1 : 0),
      char_to_flat25: (ch: string) => charTo5x5Pixels(ch || ' ').join(''),
      display_show_frames: (
        encodedFrames: string,
        delayMs: number,
        wait: number,
        loop: number,
        clear: number
      ) => {
        const frames = encodedFrames
          .split('|')
          .filter(Boolean)
          .map((s) => Array.from(s, (c) => Number(c) || 0));
        const totalUs = this.microbit.showFrames(frames, delayMs, loop !== 0, clear !== 0);
        if (wait !== 0 && totalUs > 0) {
          if (loop !== 0) {
            while (this.microbit.isDisplayAnimating()) {
              if (this.clock.advanceUs(10_000) === 'stop') return 1;
            }
          } else {
            if (this.clock.advanceUs(totalUs) === 'stop') return 1;
          }
        }
        return 0;
      },
      display_show_chars: (
        text: string,
        delayMs: number,
        wait: number,
        loop: number,
        clear: number
      ) => {
        const frames = Array.from(text, (ch) => charTo5x5Pixels(ch));
        const totalUs = this.microbit.showFrames(frames, delayMs, loop !== 0, clear !== 0);
        if (wait !== 0 && totalUs > 0) {
          if (loop !== 0) {
            while (this.microbit.isDisplayAnimating()) {
              if (this.clock.advanceUs(10_000) === 'stop') return 1;
            }
          } else {
            if (this.clock.advanceUs(totalUs) === 'stop') return 1;
          }
        }
        return 0;
      },
      display_scroll: (
        text: string,
        delayMs: number,
        wait: number,
        loop: number,
        monospace: number
      ) => {
        const totalUs = this.microbit.startScroll(text, delayMs, loop !== 0, monospace !== 0);
        if (wait !== 0 && totalUs > 0) {
          if (loop !== 0) {
            while (this.microbit.isDisplayAnimating()) {
              if (this.clock.advanceUs(10_000) === 'stop') return 1;
            }
          } else {
            if (this.clock.advanceUs(totalUs) === 'stop') return 1;
          }
        }
        return 0;
      },

      // ---- Buttons & Touch Logo ----
      button_is_pressed: (which: 'a' | 'b' | 'logo') =>
        this.microbit.isButtonPressed(which) ? 1 : 0,
      button_was_pressed: (which: 'a' | 'b' | 'logo') =>
        this.microbit.wasButtonPressed(which) ? 1 : 0,
      button_get_presses: (which: 'a' | 'b' | 'logo') =>
        this.microbit.getButtonPresses(which),

      // ---- GPIO / PWM / Pulse / NeoPixel ----
      pin_write_digital: (pin: number, val: number) => {
        this.gpio.writeDigital(pin, val, this.clock.getTimeUs());
      },
      pin_read_digital: (pin: number) => {
        const manual = this.microbit.getManualPinAnalog(pin);
        if (manual >= 0) return manual >= 512 ? 1 : 0;
        return this.gpio.readDigital(pin, this.clock.getTimeUs());
      },
      pin_write_analog: (pin: number, val: number) => {
        this.gpio.writeAnalog(pin, val, this.clock.getTimeUs());
      },
      pin_read_analog: (pin: number) => {
        const manual = this.microbit.getManualPinAnalog(pin);
        if (manual >= 0) return manual;
        return this.gpio.readAnalog(pin);
      },
      pin_set_analog_period_us: (pin: number, periodUs: number) => {
        this.gpio.setAnalogPeriodUs(pin, periodUs, this.clock.getTimeUs());
      },
      pin_is_touched: (pin: number) => (this.gpio.isTouched(pin) ? 1 : 0),
      pin_get_mode: (pin: number) => {
        const snap = this.gpio.getPinsSnapshot()[pin];
        return snap ? snap.mode : 'unused';
      },
      time_pulse_us: (pin: number, level: number, timeoutUs: number) => {
        return this.gpio.measurePulseUs(pin, level ? 1 : 0, timeoutUs, this.clock);
      },
      neopixel_show: (pin: number, hexRgb: string) => {
        const pixels: Array<[number, number, number]> = [];
        for (let i = 0; i + 6 <= hexRgb.length; i += 6) {
          pixels.push([
            parseInt(hexRgb.slice(i, i + 2), 16),
            parseInt(hexRgb.slice(i + 2, i + 4), 16),
            parseInt(hexRgb.slice(i + 4, i + 6), 16),
          ]);
        }
        this.gpio.writeNeoPixel(pin, pixels, this.clock.getTimeUs());
      },

      // ---- I2C ----
      i2c_init: (freq: number, sda: number, scl: number) => {
        return this.i2c.init(freq, sda, scl, this.clock.getTimeUs(), this.getSourceLocation());
      },
      i2c_scan: () => {
        return this.i2c.scan(this.clock.getTimeUs(), this.getSourceLocation()).join(',');
      },
      i2c_write: (addr: number, hexBuf: string) => {
        return this.i2c.write(
          addr,
          hexToBytes(hexBuf),
          this.clock.getTimeUs(),
          this.getSourceLocation()
        );
      },
      i2c_read: (addr: number, n: number) => {
        const res = this.i2c.read(addr, n, this.clock.getTimeUs(), this.getSourceLocation());
        if (!res.ok) {
          return `ERR:${res.errorCode ?? 19}`;
        }
        return bytesToHex(res.data);
      },

      // ---- Sensors ----
      get_temperature: () => this.microbit.getTemperature(),
      get_light_level: () => this.microbit.getLightLevel(),
      accel_x: () => this.microbit.getAccelX(),
      accel_y: () => this.microbit.getAccelY(),
      accel_z: () => this.microbit.getAccelZ(),
      accel_current_gesture: () => this.microbit.getCurrentGesture(),
      accel_was_gesture: (name: string) => (this.microbit.wasGesture(name) ? 1 : 0),
      accel_get_gestures: () => this.microbit.getGestures().join('|'),
      compass_heading: () => this.microbit.getCompassHeading(),
      compass_calibrate: () => this.microbit.calibrateCompass(),
      compass_is_calibrated: () => (this.microbit.isCompassCalibrated() ? 1 : 0),
      mic_sound_level: () => this.microbit.getSoundLevel(),
      mic_current_event: () => this.microbit.getCurrentSoundEvent(),
      mic_was_event: (ev: 'loud' | 'quiet') => (this.microbit.wasSoundEvent(ev) ? 1 : 0),
      mic_get_events: () => this.microbit.getSoundEvents().join('|'),
      mic_set_threshold: (ev: 'loud' | 'quiet', v: number) =>
        this.microbit.setSoundThreshold(ev, v),

      // ---- Speaker & Music ----
      speaker_on: (on: number) => this.microbit.setSpeakerOn(on !== 0),
      speaker_is_on: () => (this.microbit.isSpeakerOn() ? 1 : 0),
      set_volume: (v: number) => this.microbit.setVolume(v),
      music_play: (encoded: string, pinId: number, wait: number, loop: number) => {
        const pin = pinId >= 0 ? pinId : null;
        const items = encoded
          .split(',')
          .filter(Boolean)
          .map((pair) => {
            const [f, d] = pair.split(':');
            return {
              freqHz: Number(f) || 0,
              durationUs: (Number(d) || 0) * 1000,
              pin,
            };
          });
        const totalUs = this.microbit.queueMusic(items, loop !== 0, this.clock.getTimeUs());
        if (wait !== 0 && totalUs > 0) {
          if (loop !== 0) {
            while (this.microbit.isMusicPlaying()) {
              if (this.clock.advanceUs(10_000) === 'stop') return 1;
            }
          } else {
            if (this.clock.advanceUs(totalUs) === 'stop') return 1;
          }
        }
        return 0;
      },
      music_stop: () => this.microbit.stopMusic(this.clock.getTimeUs()),

      // ---- Radio ----
      radio_on: (on: number) => this.microbit.setRadioOn(on !== 0),
      radio_config: (group: number) => this.microbit.setRadioGroup(group),
      radio_send_str: (msg: string) =>
        this.microbit.sendRadioBytes(new TextEncoder().encode(msg), true),
      radio_send_bytes: (hex: string) =>
        this.microbit.sendRadioBytes(hexToBytes(hex), false),
      radio_receive_hex: () => {
        const bytes = this.microbit.receiveRadioBytes();
        return bytes ? bytesToHex(bytes) : '';
      },
    };
  }

  public async runProject(files: ProjectFile[], entryFile = 'main.py'): Promise<RunResult> {
    this.activeFile = entryFile;
    this.activeLine = 1;
    this.runOutcome = { kind: 'ok', detail: '' };

    const stderrLines: string[] = [];
    const stdoutBytes: number[] = [];
    const stderrBytes: number[] = [];
    const decoder = new TextDecoder();

    const flushStream = (bytes: number[], emit: (line: string) => void) => {
      if (bytes.length === 0) return;
      const text = decoder.decode(new Uint8Array(bytes)).replace(/\r$/, '');
      bytes.length = 0;
      if (text.length > 0) emit(text);
    };

    const pushChunk = (
      chunk: unknown,
      bytes: number[],
      emit: (line: string) => void
    ) => {
      if (typeof chunk === 'string') {
        emit(chunk);
        return;
      }
      if (chunk instanceof Uint8Array) {
        for (let i = 0; i < chunk.length; i++) {
          const b = chunk[i];
          if (b === 10) {
            const text = decoder.decode(new Uint8Array(bytes)).replace(/\r$/, '');
            bytes.length = 0;
            emit(text);
          } else {
            bytes.push(b);
          }
        }
      }
    };

    this.flushStdoutFn = () => flushStream(stdoutBytes, (l) => this.callbacks.onStdout(l));

    const mp = await loadMicroPython({
      ...(this.wasmUrl ? { url: this.wasmUrl } : {}),
      linebuffer: false,
      stdout: (chunk: unknown) => pushChunk(chunk, stdoutBytes, (l) => this.callbacks.onStdout(l)),
      stderr: (chunk: unknown) =>
        pushChunk(chunk, stderrBytes, (l) => {
          stderrLines.push(l);
          this.callbacks.onStderr(l);
        }),
    });

    mp.registerJsModule('_sim_hal', this.createHalBridge());

    // 1. Mount built-in micro:bit V2 standard libraries into VFS
    for (const [name, source] of Object.entries(BUILTIN_PY_MODULES)) {
      mp.FS.writeFile(`/${name}`, source);
    }

    // Ensure root VFS `/` is at the front of sys.path and override built-in C time/utime/machine
    // with our deterministic VirtualClock-backed modules via sys.modules.
    mp.runPython(`
import sys
if '/' not in sys.path:
    sys.path.insert(0, '/')
import _sim_runtime
import _sim_utime
import _sim_machine
sys.modules['utime'] = _sim_utime
sys.modules['time'] = _sim_utime
sys.modules['machine'] = _sim_machine
`);

    // 2. Mount all user project files (3-tier compile-safe instrumentation:
    //    statement+loop hooks -> loop-only hooks -> raw unmodified source)
    const fileMap = new Map<string, string>();
    for (const f of files) {
      const cleanName = f.name.replace(/^\/+/, '');
      fileMap.set(cleanName, f.content);
      const instrumentedFull = instrumentPythonSource(f.content, cleanName, {
        enableLineHooks: true,
      });
      const instrumentedLoopsOnly = instrumentPythonSource(f.content, cleanName, {
        enableLineHooks: false,
      });

      mp.FS.writeFile(`/__raw_${cleanName}`, f.content);
      mp.FS.writeFile(`/__loop_${cleanName}`, instrumentedLoopsOnly);
      mp.FS.writeFile(`/${cleanName}`, instrumentedFull);
      mp.runPython(`
try:
    with open(${JSON.stringify('/' + cleanName)}, 'r') as _f:
        compile(_f.read(), ${JSON.stringify(cleanName)}, 'exec')
except SyntaxError:
    try:
        with open(${JSON.stringify('/__loop_' + cleanName)}, 'r') as _lf:
            _lsrc = _lf.read()
        compile(_lsrc, ${JSON.stringify(cleanName)}, 'exec')
        with open(${JSON.stringify('/' + cleanName)}, 'w') as _dst:
            _dst.write(_lsrc)
    except SyntaxError:
        with open(${JSON.stringify('/__raw_' + cleanName)}, 'r') as _raw:
            _src = _raw.read()
        with open(${JSON.stringify('/' + cleanName)}, 'w') as _dst:
            _dst.write(_src)
`);
    }

    const cleanEntry = entryFile.replace(/^\/+/, '');
    if (!fileMap.has(cleanEntry)) {
      const msg = `Entry file "${cleanEntry}" not found in project.`;
      this.callbacks.onStderr(msg);
      return { completedNormally: false, stoppedByUser: false, errorMessage: msg };
    }

    // 3. Execute entry file using exec() so tracebacks report exact user filename and line numbers
    // and SimStopError unwinds `try ... finally` cleanly!
    mp.runPython(`
import sys, io, _sim_hal
try:
    with open(${JSON.stringify('/' + cleanEntry)}, 'r') as _entry_f:
        _code = compile(_entry_f.read(), ${JSON.stringify(cleanEntry)}, 'exec')
    _g = {"__name__": "__main__", "__file__": ${JSON.stringify(cleanEntry)}}
    exec(_code, _g)
    _sim_hal.set_run_outcome("ok", "")
except SimStopError:
    _sim_hal.set_run_outcome("stopped", "")
except SystemExit:
    _sim_hal.set_run_outcome("ok", "")
except BaseException as _exc:
    _buf = io.StringIO()
    sys.print_exception(_exc, _buf)
    _tb = _buf.getvalue().strip()
    _sim_hal.set_run_outcome("error", _tb if _tb else (type(_exc).__name__ + ": " + str(_exc)))
`);

    // Flush any partial stdout/stderr written without a trailing newline (e.g. print(..., end=""))
    flushStream(stdoutBytes, (l) => this.callbacks.onStdout(l));
    flushStream(stderrBytes, (l) => {
      stderrLines.push(l);
      this.callbacks.onStderr(l);
    });
    this.flushStdoutFn = null;

    if (this.runOutcome.kind === 'stopped') {
      return { completedNormally: false, stoppedByUser: true, errorMessage: null };
    }
    if (this.runOutcome.kind === 'error') {
      const errText = this.runOutcome.detail || stderrLines.join('\n');
      for (const line of errText.split('\n')) {
        this.callbacks.onStderr(line);
      }
      return { completedNormally: false, stoppedByUser: false, errorMessage: errText };
    }
    return { completedNormally: true, stoppedByUser: false, errorMessage: null };
  }
}
