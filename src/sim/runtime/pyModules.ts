/**
 * Built-in pure-MicroPython standard libraries for BBC micro:bit V2,
 * mounted into the MicroPython WebAssembly Virtual Filesystem (/) at boot.
 *
 * All hardware interactions route strictly through `_sim_hal` (registered by TS)
 * using status codes (never throwing JS exceptions across the WASM boundary).
 */

export const SIM_RUNTIME_PY = `
import builtins
import _sim_hal

class SimStopError(BaseException):
    pass

def __sim_line(filename, lineno):
    if _sim_hal.line_tick(filename, lineno) != 0:
        raise SimStopError("Simulation stopped")
    return True

def __sim_tick(filename, lineno):
    if _sim_hal.loop_tick(filename, lineno) != 0:
        raise SimStopError("Simulation stopped")
    return True

def __sim_iter(filename, lineno, iterable):
    for item in iterable:
        if _sim_hal.loop_tick(filename, lineno) != 0:
            raise SimStopError("Simulation stopped")
        yield item

builtins.__sim_line = __sim_line
builtins.__sim_tick = __sim_tick
builtins.__sim_iter = __sim_iter
builtins.SimStopError = SimStopError
`;

export const UTIME_PY = `
import _sim_hal

def _check_stop(rc):
    if rc != 0:
        raise SimStopError("Simulation stopped")

def sleep(seconds):
    if seconds < 0:
        raise ValueError("sleep length must be non-negative")
    _check_stop(_sim_hal.sleep_us(int(seconds * 1000000)))

def sleep_ms(ms):
    if ms < 0:
        return
    _check_stop(_sim_hal.sleep_us(int(ms * 1000)))

def sleep_us(us):
    if us < 0:
        return
    _check_stop(_sim_hal.sleep_us(int(us)))

def ticks_ms():
    return _sim_hal.time_ms()

def ticks_us():
    return _sim_hal.time_us()

def ticks_add(ticks, delta):
    return (ticks + delta) & 0x3FFFFFFF

def ticks_diff(ticks1, ticks2):
    diff = (ticks1 - ticks2) & 0x3FFFFFFF
    if diff >= 0x20000000:
        diff -= 0x40000000
    return diff

def time():
    return _sim_hal.time_ms() // 1000
`;

export const MACHINE_PY = `
import _sim_hal

def time_pulse_us(pin, pulse_level, timeout_us=1000000):
    pin_id = pin._pin_id if hasattr(pin, "_pin_id") else int(pin)
    rc = _sim_hal.time_pulse_us(pin_id, 1 if pulse_level else 0, int(timeout_us))
    if rc == -999:
        raise SimStopError("Simulation stopped")
    return rc

def freq():
    return 64000000

def unique_id():
    return b"\\xde\\xad\\xbe\\xef\\x00\\x02\\x42\\x01"

def reset():
    _sim_hal.log_event("system", "info", "machine.reset() called")
    raise SimStopError("Soft reset requested")

def disable_irq():
    return 0

def enable_irq(state=0):
    return None
`;

export const NEOPIXEL_PY = `
import _sim_hal

class NeoPixel:
    def __init__(self, pin, n, bpp=3):
        self.pin = pin
        self._pin_id = pin._pin_id if hasattr(pin, "_pin_id") else int(pin)
        self.n = int(n)
        self.bpp = int(bpp)
        self._buf = [(0, 0, 0) for _ in range(self.n)]

    def __len__(self):
        return self.n

    def __getitem__(self, index):
        return self._buf[index]

    def __setitem__(self, index, val):
        if isinstance(index, slice):
            indices = range(*index.indices(self.n))
            for i, v in zip(indices, val):
                self._buf[i] = (int(v[0]) & 255, int(v[1]) & 255, int(v[2]) & 255)
        else:
            self._buf[index] = (int(val[0]) & 255, int(val[1]) & 255, int(val[2]) & 255)

    def fill(self, color):
        c = (int(color[0]) & 255, int(color[1]) & 255, int(color[2]) & 255)
        for i in range(self.n):
            self._buf[i] = c

    def clear(self):
        self.fill((0, 0, 0))
        self.show()

    def show(self):
        parts = []
        for r, g, b in self._buf:
            parts.append("%02x%02x%02x" % (r, g, b))
        _sim_hal.neopixel_show(self._pin_id, "".join(parts))

    def write(self):
        self.show()
`;

export const RADIO_PY = `
import _sim_hal

def on():
    _sim_hal.radio_on(1)

def off():
    _sim_hal.radio_on(0)

def config(length=32, queue=3, channel=7, power=6, address=0x75626974, group=0, data_rate=1):
    _sim_hal.radio_config(int(group))

def reset():
    _sim_hal.radio_config(0)

def send(message):
    if not isinstance(message, str):
        raise TypeError("message must be str")
    _sim_hal.radio_send_str(message)

def send_bytes(message):
    hex_str = "".join("%02x" % b for b in message)
    _sim_hal.radio_send_bytes(hex_str)

def receive_bytes():
    hex_str = _sim_hal.radio_receive_hex()
    if not hex_str:
        return None
    out = bytearray(len(hex_str) // 2)
    for i in range(0, len(hex_str), 2):
        out[i // 2] = int(hex_str[i:i+2], 16)
    return bytes(out)

def receive():
    raw = receive_bytes()
    if raw is None:
        return None
    if len(raw) >= 3 and raw[0] == 1 and raw[1] == 0 and raw[2] == 1:
        return raw[3:].decode("utf-8")
    return raw.decode("utf-8")

def receive_full():
    raw = receive_bytes()
    if raw is None:
        return None
    return (raw, -42, _sim_hal.time_us())
`;

export const MUSIC_PY = `
import _sim_hal
from microbit import pin0

_ticks = 4
_bpm = 120

_NOTE_OFFSETS = {
    "c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11
}

def set_tempo(ticks=4, bpm=120):
    global _ticks, _bpm
    _ticks = max(1, int(ticks))
    _bpm = max(1, int(bpm))

def get_tempo():
    return (_ticks, _bpm)

def reset():
    set_tempo(4, 120)

def _pin_to_id(pin):
    if pin is None:
        return -1
    return pin._pin_id if hasattr(pin, "_pin_id") else int(pin)

def _parse_notes(notes):
    if isinstance(notes, str):
        notes = [notes]
    octave = 4
    duration_ticks = 4
    tick_ms = (60000.0 / _bpm) / _ticks
    encoded = []
    for raw in notes:
        s = raw.strip().lower()
        if not s:
            continue
        if ":" in s:
            note_part, dur_part = s.split(":", 1)
            duration_ticks = max(1, int(dur_part))
        else:
            note_part = s
        dur_ms = int(round(duration_ticks * tick_ms))
        if note_part.startswith("r"):
            if len(note_part) > 1 and note_part[1:].isdigit():
                octave = int(note_part[1:])
            encoded.append("0:%d" % dur_ms)
            continue
        letter = note_part[0]
        if letter not in _NOTE_OFFSETS:
            raise ValueError("Invalid note: " + raw)
        idx = 1
        semitone = _NOTE_OFFSETS[letter]
        if idx < len(note_part) and note_part[idx] in ("#", "b"):
            semitone += 1 if note_part[idx] == "#" else -1
            idx += 1
        if idx < len(note_part):
            octave = int(note_part[idx:])
        midi = (octave + 1) * 12 + semitone
        freq = int(round(440.0 * (2.0 ** ((midi - 69) / 12.0))))
        encoded.append("%d:%d" % (freq, dur_ms))
    return ",".join(encoded)

def pitch(frequency, duration=-1, pin=pin0, wait=True):
    freq = int(frequency)
    dur_ms = int(duration)
    pin_id = _pin_to_id(pin)
    if dur_ms < 0:
        _sim_hal.music_play("%d:0" % freq, pin_id, 0, 0)
        return
    rc = _sim_hal.music_play("%d:%d" % (freq, dur_ms), pin_id, 1 if wait else 0, 0)
    if rc != 0:
        raise SimStopError("Simulation stopped")

def play(music, pin=pin0, wait=True, loop=False):
    encoded = _parse_notes(music)
    if not encoded:
        return
    pin_id = _pin_to_id(pin)
    rc = _sim_hal.music_play(encoded, pin_id, 1 if wait else 0, 1 if loop else 0)
    if rc != 0:
        raise SimStopError("Simulation stopped")

def stop(pin=pin0):
    _sim_hal.music_stop()

DADADADUM = ["r4:2", "g", "g", "g", "eb:8", "r:2", "f", "f", "f", "d:8"]
ENTERTAINER = ["d4:1", "d#", "e", "c5:2", "e4:1", "c5:2", "e4:1", "c5:3", "c:1", "d", "d#", "e", "c", "d", "e:2", "b4:1", "d5:2", "c:4"]
PRELUDE = ["c4:1", "e", "g", "c5", "e", "g4", "c5", "e", "c4", "e", "g", "c5", "e", "g4", "c5", "e"]
ODE = ["e4", "e", "f", "g", "g", "f", "e", "d", "c", "c", "d", "e", "e:6", "d:2", "d:8"]
NYAN = ["f#5:2", "g#", "c#:1", "d#:2", "b4:1", "d5:1", "c#", "b4:2", "b", "c#5", "d", "d:1", "c#", "b4:1", "c#5:1", "d#", "f#", "g#", "d#", "f#", "c#", "d", "b4", "c#5", "b4"]
RINGTONE = ["c4:1", "d", "e:2", "g", "d:1", "e", "f:2", "a", "e:1", "f", "g:2", "b", "c5:4"]
FUNK = ["c2:2", "c", "d#", "c:1", "f:2", "c:1", "f:2", "f#", "g", "c", "c", "g", "c:1", "f#:2", "c:1", "f#:2", "f", "d#"]
BLUES = ["c2:2", "e", "g", "a", "a#", "a", "g", "e", "c2:2", "e", "g", "a", "a#", "a", "g", "e"]
BIRTHDAY = ["c4:3", "c:1", "d:4", "c:4", "f", "e:8", "c:3", "c:1", "d:4", "c:4", "g", "f:8"]
WEDDING = ["c4:4", "f:3", "f:1", "f:8", "c:4", "g:3", "e:1", "f:8"]
FUNERAL = ["c3:4", "c:3", "c:1", "c:4", "d#:3", "d:1", "d:3", "c:1", "c:3", "b2:1", "c3:4"]
PUNCHLINE = ["c4:3", "g3:1", "f#", "g", "g#:3", "g", "r", "b", "c4"]
PYTHON = ["d5:1", "b4", "r", "b", "b", "a#", "b", "g5", "r", "d", "d", "r", "b4", "c5", "r", "c", "c", "r", "d", "e:5", "c:1", "a4", "r", "a", "a", "g#", "a", "f#5"]
BADDY = ["c3:3", "r", "d:2", "d#", "r", "c", "r", "f#:8"]
CHASE = ["a4:1", "b", "c5", "b4", "a:2", "r", "a:1", "b", "c5", "b4", "a:2", "r", "a:2", "e5", "d#", "e", "f", "e", "d#", "e", "b4:1", "c5", "d", "c", "b4:2"]
BA_DING = ["b5:1", "e6:3"]
WAWAWAWAA = ["e3:3", "r:1", "d#:3", "r:1", "d:4", "r:1", "c#:8"]
JUMP_UP = ["c5:1", "d", "e", "f", "g"]
JUMP_DOWN = ["g5:1", "f", "e", "d", "c"]
POWER_UP = ["g4:1", "c5", "e", "g:2", "e:1", "g:3"]
POWER_DOWN = ["g5:1", "d#", "c", "g4:2", "b:1", "c5:3"]
`;

export const MICROBIT_PY = `
import _sim_hal

def _check_stop(rc):
    if rc != 0:
        raise SimStopError("Simulation stopped")

def sleep(ms):
    if ms < 0:
        raise ValueError("sleep length must be non-negative")
    _check_stop(_sim_hal.sleep_us(int(ms * 1000)))

def running_time():
    return _sim_hal.time_ms()

def temperature():
    return _sim_hal.get_temperature()

def set_volume(v):
    _sim_hal.set_volume(int(v))

def panic(n=0):
    _sim_hal.log_event("system", "error", "microbit.panic(%d)" % int(n))
    display.show(Image.SAD)
    raise RuntimeError("microbit.panic(%d)" % int(n))

def reset():
    _sim_hal.log_event("system", "info", "microbit.reset() called")
    raise SimStopError("Soft reset requested")

def scale(value, from_, to):
    from_min, from_max = from_
    to_min, to_max = to
    if from_max == from_min:
        return to_min
    ratio = (value - from_min) / (from_max - from_min)
    res = to_min + ratio * (to_max - to_min)
    if isinstance(to_min, int) and isinstance(to_max, int):
        return int(round(res))
    return res

class Image:
    def __init__(self, *args):
        if len(args) == 0:
            self._w = 5
            self._h = 5
            self._pixels = bytearray(25)
        elif len(args) == 1 and isinstance(args[0], str):
            rows = [r for r in args[0].strip(":").split(":") if r != ""]
            self._h = len(rows)
            self._w = len(rows[0]) if self._h > 0 else 0
            self._pixels = bytearray(self._w * self._h)
            for y, row in enumerate(rows):
                for x, ch in enumerate(row[:self._w]):
                    self._pixels[y * self._w + x] = min(9, max(0, int(ch)))
        elif len(args) == 2:
            self._w = int(args[0])
            self._h = int(args[1])
            self._pixels = bytearray(self._w * self._h)
        elif len(args) == 3:
            self._w = int(args[0])
            self._h = int(args[1])
            buf = args[2]
            self._pixels = bytearray(min(9, max(0, int(b))) for b in buf[:self._w * self._h])
        else:
            raise TypeError("Invalid Image arguments")

    def width(self):
        return self._w

    def height(self):
        return self._h

    def get_pixel(self, x, y):
        return self._pixels[y * self._w + x]

    def set_pixel(self, x, y, value):
        self._pixels[y * self._w + x] = min(9, max(0, int(value)))

    def fill(self, value):
        v = min(9, max(0, int(value)))
        for i in range(len(self._pixels)):
            self._pixels[i] = v

    def copy(self):
        return Image(self._w, self._h, self._pixels)

    def invert(self):
        return Image(self._w, self._h, bytearray(9 - p for p in self._pixels))

    def shift_left(self, n):
        out = Image(self._w, self._h)
        for y in range(self._h):
            for x in range(self._w):
                sx = x + n
                if 0 <= sx < self._w:
                    out.set_pixel(x, y, self.get_pixel(sx, y))
        return out

    def shift_right(self, n):
        return self.shift_left(-n)

    def shift_up(self, n):
        out = Image(self._w, self._h)
        for y in range(self._h):
            sy = y + n
            if 0 <= sy < self._h:
                for x in range(self._w):
                    out.set_pixel(x, y, self.get_pixel(x, sy))
        return out

    def shift_down(self, n):
        return self.shift_up(-n)

    def crop(self, x, y, w, h):
        out = Image(int(w), int(h))
        for cy in range(int(h)):
            for cx in range(int(w)):
                sx, sy = int(x) + cx, int(y) + cy
                if 0 <= sx < self._w and 0 <= sy < self._h:
                    out.set_pixel(cx, cy, self.get_pixel(sx, sy))
        return out

    def __add__(self, other):
        out = Image(self._w, self._h)
        for i in range(len(self._pixels)):
            out._pixels[i] = min(9, self._pixels[i] + other._pixels[i])
        return out

    def __sub__(self, other):
        out = Image(self._w, self._h)
        for i in range(len(self._pixels)):
            out._pixels[i] = max(0, self._pixels[i] - other._pixels[i])
        return out

    def __mul__(self, factor):
        out = Image(self._w, self._h)
        for i in range(len(self._pixels)):
            out._pixels[i] = min(9, max(0, int(round(self._pixels[i] * factor))))
        return out

    def __rmul__(self, factor):
        return self.__mul__(factor)

    def _to_flat25(self):
        out = []
        for y in range(5):
            for x in range(5):
                if x < self._w and y < self._h:
                    out.append(str(self.get_pixel(x, y)))
                else:
                    out.append("0")
        return "".join(out)

    def __repr__(self):
        rows = []
        for y in range(self._h):
            rows.append("".join(str(self.get_pixel(x, y)) for x in range(self._w)))
        return "Image('%s')" % ":".join(rows)

Image.HEART = Image("09090:99999:99999:09990:00900")
Image.HEART_SMALL = Image("00000:09090:09990:00900:00000")
Image.HAPPY = Image("00000:09090:00000:90009:09990")
Image.SMILE = Image("00000:00000:00000:90009:09990")
Image.SAD = Image("00000:09090:00000:09990:90009")
Image.CONFUSED = Image("00000:09090:00000:09090:90909")
Image.ANGRY = Image("90009:09090:00000:99999:90909")
Image.ASLEEP = Image("00000:99099:00000:09990:00000")
Image.SURPRISED = Image("09090:00000:00900:09090:00900")
Image.SILLY = Image("90009:00000:99999:00909:00999")
Image.FABULOUS = Image("99999:99099:00000:09090:09990")
Image.MEH = Image("09090:00000:00090:00900:09000")
Image.YES = Image("00000:00009:00090:90900:09000")
Image.NO = Image("90009:09090:00900:09090:90009")
Image.TRIANGLE = Image("00000:00900:09090:99999:00000")
Image.TRIANGLE_LEFT = Image("90000:99000:90900:90090:99999")
Image.CHESSBOARD = Image("09090:90909:09090:90909:09090")
Image.DIAMOND = Image("00900:09090:90009:09090:00900")
Image.DIAMOND_SMALL = Image("00000:00900:09090:00900:00000")
Image.SQUARE = Image("99999:90009:90009:90009:99999")
Image.SQUARE_SMALL = Image("00000:09990:09090:09990:00000")
Image.DUCK = Image("09900:99900:09999:09990:00000")
Image.HOUSE = Image("00900:09990:99999:09990:09090")
Image.PACMAN = Image("09999:99090:99900:99990:09999")
Image.TARGET = Image("00900:09990:99099:09990:00900")
Image.GHOST = Image("09990:90909:99999:99999:90909")
Image.SKULL = Image("09990:90909:99999:09990:09990")
Image.STICKFIGURE = Image("00900:99999:00900:09090:90009")
Image.UMBRELLA = Image("09990:99999:00900:90900:09900")
Image.SNAKE = Image("99000:99099:09090:09990:00000")
Image.ARROW_N = Image("00900:09990:90909:00900:00900")
Image.ARROW_NE = Image("00999:00099:00909:09000:90000")
Image.ARROW_E = Image("00900:00090:99999:00090:00900")
Image.ARROW_SE = Image("90000:09000:00909:00099:00999")
Image.ARROW_S = Image("00900:00900:90909:09990:00900")
Image.ARROW_SW = Image("00009:00090:90900:99000:99900")
Image.ARROW_W = Image("00900:09000:99999:09000:00900")
Image.ARROW_NW = Image("99900:99000:90900:00090:00009")
Image.ALL_ARROWS = (
    Image.ARROW_N, Image.ARROW_NE, Image.ARROW_E, Image.ARROW_SE,
    Image.ARROW_S, Image.ARROW_SW, Image.ARROW_W, Image.ARROW_NW
)
Image.CLOCK12 = Image("00900:00900:00900:00000:00000")
Image.CLOCK1 = Image("00090:00090:00900:00000:00000")
Image.CLOCK2 = Image("00000:00099:00900:00000:00000")
Image.CLOCK3 = Image("00000:00000:00999:00000:00000")
Image.CLOCK4 = Image("00000:00000:00900:00099:00000")
Image.CLOCK5 = Image("00000:00000:00900:00090:00090")
Image.CLOCK6 = Image("00000:00000:00900:00900:00900")
Image.CLOCK7 = Image("00000:00000:00900:09000:09000")
Image.CLOCK8 = Image("00000:00000:00900:99000:00000")
Image.CLOCK9 = Image("00000:00000:99900:00000:00000")
Image.CLOCK10 = Image("00000:99000:00900:00000:00000")
Image.CLOCK11 = Image("09000:09000:00900:00000:00000")
Image.ALL_CLOCKS = (
    Image.CLOCK12, Image.CLOCK1, Image.CLOCK2, Image.CLOCK3,
    Image.CLOCK4, Image.CLOCK5, Image.CLOCK6, Image.CLOCK7,
    Image.CLOCK8, Image.CLOCK9, Image.CLOCK10, Image.CLOCK11
)
Image.MUSIC_CROTCHET = Image("00900:00900:00900:99900:99900")
Image.MUSIC_QUAVER = Image("00900:00990:00909:99900:99900")
Image.MUSIC_QUAVERS = Image("09999:09009:09009:99099:99099")

class _Display:
    def get_pixel(self, x, y):
        return _sim_hal.display_get_pixel(int(x), int(y))

    def set_pixel(self, x, y, value):
        _sim_hal.display_set_pixel(int(x), int(y), int(value))

    def clear(self):
        _sim_hal.display_clear()

    def on(self):
        _sim_hal.display_on(1)

    def off(self):
        _sim_hal.display_on(0)

    def is_on(self):
        return bool(_sim_hal.display_is_on())

    def read_light_level(self):
        return _sim_hal.get_light_level()

    def show(self, value, delay=400, wait=True, loop=False, clear=False):
        if isinstance(value, Image):
            rc = _sim_hal.display_show_frames(value._to_flat25(), int(delay), 1 if wait else 0, 1 if loop else 0, 1 if clear else 0)
            _check_stop(rc)
            return
        if isinstance(value, (int, float)):
            value = str(value)
        if isinstance(value, str):
            if len(value) == 0:
                self.clear()
                return
            rc = _sim_hal.display_show_chars(value, int(delay), 1 if wait else 0, 1 if loop else 0, 1 if clear else 0)
            _check_stop(rc)
            return
        frames = []
        for item in value:
            if isinstance(item, Image):
                frames.append(item._to_flat25())
            else:
                frames.append(_sim_hal.char_to_flat25(str(item)[0] if str(item) else " "))
        if frames:
            rc = _sim_hal.display_show_frames("|".join(frames), int(delay), 1 if wait else 0, 1 if loop else 0, 1 if clear else 0)
            _check_stop(rc)

    def scroll(self, value, delay=150, wait=True, loop=False, monospace=False):
        rc = _sim_hal.display_scroll(str(value), int(delay), 1 if wait else 0, 1 if loop else 0, 1 if monospace else 0)
        _check_stop(rc)

display = _Display()

class _Button:
    def __init__(self, which):
        self._which = which

    def is_pressed(self):
        return bool(_sim_hal.button_is_pressed(self._which))

    def was_pressed(self):
        return bool(_sim_hal.button_was_pressed(self._which))

    def get_presses(self):
        return _sim_hal.button_get_presses(self._which)

button_a = _Button("a")
button_b = _Button("b")

class _TouchLogo:
    CAPACITIVE = 1
    RESISTIVE = 0

    def is_touched(self):
        return bool(_sim_hal.button_is_pressed("logo"))

    def set_touch_mode(self, mode):
        pass

pin_logo = _TouchLogo()

class _MicroBitPin:
    NO_PULL = 0
    PULL_UP = 1
    PULL_DOWN = 2
    CAPACITIVE = 1
    RESISTIVE = 0

    def __init__(self, pin_id):
        self._pin_id = pin_id

    def write_digital(self, value):
        _sim_hal.pin_write_digital(self._pin_id, 1 if value else 0)

    def read_digital(self):
        return _sim_hal.pin_read_digital(self._pin_id)

    def write_analog(self, value):
        _sim_hal.pin_write_analog(self._pin_id, int(value))

    def read_analog(self):
        return _sim_hal.pin_read_analog(self._pin_id)

    def set_analog_period(self, period_ms):
        _sim_hal.pin_set_analog_period_us(self._pin_id, int(period_ms * 1000))

    def set_analog_period_microseconds(self, period_us):
        _sim_hal.pin_set_analog_period_us(self._pin_id, int(period_us))

    def is_touched(self):
        return bool(_sim_hal.pin_is_touched(self._pin_id))

    def set_touch_mode(self, mode):
        pass

    def set_pull(self, pull):
        pass

    def get_pull(self):
        return self.NO_PULL

    def get_mode(self):
        return _sim_hal.pin_get_mode(self._pin_id)

pin0 = _MicroBitPin(0)
pin1 = _MicroBitPin(1)
pin2 = _MicroBitPin(2)
pin3 = _MicroBitPin(3)
pin4 = _MicroBitPin(4)
pin5 = _MicroBitPin(5)
pin6 = _MicroBitPin(6)
pin7 = _MicroBitPin(7)
pin8 = _MicroBitPin(8)
pin9 = _MicroBitPin(9)
pin10 = _MicroBitPin(10)
pin11 = _MicroBitPin(11)
pin12 = _MicroBitPin(12)
pin13 = _MicroBitPin(13)
pin14 = _MicroBitPin(14)
pin15 = _MicroBitPin(15)
pin16 = _MicroBitPin(16)
pin19 = _MicroBitPin(19)
pin20 = _MicroBitPin(20)
pin_speaker = _MicroBitPin(0)

class _I2C:
    def init(self, freq=100000, sda=pin20, scl=pin19):
        sda_id = sda._pin_id if hasattr(sda, "_pin_id") else int(sda)
        scl_id = scl._pin_id if hasattr(scl, "_pin_id") else int(scl)
        _sim_hal.i2c_init(int(freq), sda_id, scl_id)

    def scan(self):
        csv = _sim_hal.i2c_scan()
        if not csv:
            return []
        return [int(x) for x in csv.split(",")]

    def write(self, addr, buf, repeat=False):
        if isinstance(buf, (bytes, bytearray)):
            hex_str = "".join("%02x" % b for b in buf)
        elif isinstance(buf, str):
            hex_str = "".join("%02x" % ord(c) for c in buf)
        else:
            hex_str = "".join("%02x" % int(b) for b in buf)
        rc = _sim_hal.i2c_write(int(addr), hex_str)
        if rc < 0:
            raise OSError(-rc)

    def read(self, addr, n, repeat=False):
        res = _sim_hal.i2c_read(int(addr), int(n))
        if res.startswith("ERR:"):
            raise OSError(int(res[4:]))
        out = bytearray(len(res) // 2)
        for i in range(0, len(res), 2):
            out[i // 2] = int(res[i:i+2], 16)
        return bytes(out)

i2c = _I2C()

class _SPI:
    def init(self, baudrate=1000000, bits=8, mode=0, sclk=pin13, mosi=pin15, miso=pin14):
        _sim_hal.log_event("gpio", "warn", "SPI initialized (virtual loopback mode; no external SPI slave attached).")

    def read(self, nbytes, write=0x00):
        return bytes([write & 0xFF] * int(nbytes))

    def write(self, buffer):
        _sim_hal.log_event("gpio", "info", "SPI write (%d bytes)" % len(buffer))

    def write_readinto(self, out_buf, in_buf):
        for i in range(min(len(out_buf), len(in_buf))):
            in_buf[i] = 0

spi = _SPI()

class _UART:
    def init(self, baudrate=9600, bits=8, parity=None, stop=1, tx=None, rx=None):
        _sim_hal.log_event("system", "info", "UART initialized at %d baud" % int(baudrate))

    def any(self):
        return False

    def read(self, nbytes=None):
        return None

    def readline(self):
        return None

    def write(self, buf):
        if isinstance(buf, (bytes, bytearray)):
            s = buf.decode("utf-8")
        else:
            s = str(buf)
        print(s, end="")
        return len(s)

uart = _UART()

class _Accelerometer:
    def get_x(self):
        return _sim_hal.accel_x()

    def get_y(self):
        return _sim_hal.accel_y()

    def get_z(self):
        return _sim_hal.accel_z()

    def get_values(self):
        return (self.get_x(), self.get_y(), self.get_z())

    def get_strength(self):
        x, y, z = self.get_values()
        return int((x * x + y * y + z * z) ** 0.5)

    def current_gesture(self):
        return _sim_hal.accel_current_gesture()

    def is_gesture(self, name):
        return self.current_gesture() == name

    def was_gesture(self, name):
        return bool(_sim_hal.accel_was_gesture(str(name)))

    def get_gestures(self):
        csv = _sim_hal.accel_get_gestures()
        if not csv:
            return ()
        return tuple(csv.split("|"))

accelerometer = _Accelerometer()

class _Compass:
    def calibrate(self):
        _sim_hal.compass_calibrate()

    def is_calibrated(self):
        return bool(_sim_hal.compass_is_calibrated())

    def clear_calibration(self):
        pass

    def heading(self):
        return _sim_hal.compass_heading()

    def get_x(self):
        import math
        return int(40000 * math.cos(math.radians(self.heading())))

    def get_y(self):
        import math
        return int(40000 * math.sin(math.radians(self.heading())))

    def get_z(self):
        return 0

    def get_field_strength(self):
        return 40000

compass = _Compass()

class SoundEvent:
    LOUD = "loud"
    QUIET = "quiet"

class _Microphone:
    def sound_level(self):
        return _sim_hal.mic_sound_level()

    def current_event(self):
        return _sim_hal.mic_current_event()

    def was_event(self, event):
        return bool(_sim_hal.mic_was_event(str(event)))

    def get_events(self):
        csv = _sim_hal.mic_get_events()
        if not csv:
            return ()
        return tuple(csv.split("|"))

    def set_threshold(self, event, value):
        _sim_hal.mic_set_threshold(str(event), int(value))

microphone = _Microphone()

class _Speaker:
    def on(self):
        _sim_hal.speaker_on(1)

    def off(self):
        _sim_hal.speaker_on(0)

    def is_on(self):
        return bool(_sim_hal.speaker_is_on())

speaker = _Speaker()
`;

export const MAQUEEN_PY = `
"""
Pure-MicroPython driver for DFRobot Maqueen Lite (V4.2 / ROB0148) on BBC micro:bit V2.
Built strictly on standard micro:bit V2 MicroPython APIs (microbit, neopixel, machine, utime)
so the exact same file works unmodified both in this simulator and on physical hardware.
"""

from microbit import (
    i2c,
    pin0,
    pin1,
    pin2,
    pin8,
    pin12,
    pin13,
    pin14,
    pin15,
    pin16,
    sleep,
)
import neopixel
import machine
import utime

# Hardware constants (Maqueen Lite V4.2 / ROB0148)
I2C_ADDR = 0x10
REG_LEFT_MOTOR = 0x00
REG_RIGHT_MOTOR = 0x02
REG_SERVO_S1 = 0x14
REG_SERVO_S2 = 0x15
REG_VERSION_LEN = 0x32
REG_VERSION_DATA = 0x33

LEFT = 0
RIGHT = 1
BOTH = 2
ALL = -1

FORWARD = 0
BACKWARD = 1

S1 = 0
S2 = 1

# DFRobot Mini NEC IR Remote command codes
IR_POWER = 0x00
IR_VOL_UP = 0x01
IR_FUNC = 0x02
IR_PREV = 0x04
IR_PLAY = 0x05
IR_NEXT = 0x06
IR_DOWN = 0x08
IR_VOL_DOWN = 0x09
IR_UP = 0x0A
IR_0 = 0x0C
IR_EQ = 0x0D
IR_REPT = 0x0E
IR_1 = 0x10
IR_2 = 0x11
IR_3 = 0x12
IR_4 = 0x14
IR_5 = 0x15
IR_6 = 0x16
IR_7 = 0x18
IR_8 = 0x19
IR_9 = 0x1A

_rgb = neopixel.NeoPixel(pin15, 4)


def _clamp(value, lo, hi):
    v = int(value)
    if v < lo:
        return lo
    if v > hi:
        return hi
    return v


def motor_run(motor, direction, speed):
    """Run LEFT (0), RIGHT (1), or BOTH (2) motors in FORWARD (0) or BACKWARD (1) at PWM 0..255."""
    d = 1 if direction else 0
    s = _clamp(speed, 0, 255)
    if motor == LEFT:
        i2c.write(I2C_ADDR, bytearray([REG_LEFT_MOTOR, d, s]))
    elif motor == RIGHT:
        i2c.write(I2C_ADDR, bytearray([REG_RIGHT_MOTOR, d, s]))
    elif motor == BOTH:
        i2c.write(I2C_ADDR, bytearray([REG_LEFT_MOTOR, d, s]))
        i2c.write(I2C_ADDR, bytearray([REG_RIGHT_MOTOR, d, s]))
    else:
        raise ValueError("motor must be LEFT (0), RIGHT (1), or BOTH (2)")


def motor_stop(motor=BOTH):
    """Stop LEFT, RIGHT, or BOTH motors."""
    motor_run(motor, FORWARD, 0)


def set_motor_speed(left_speed, right_speed):
    """Set signed motor speeds (-255..255) independently for left and right wheels."""
    l_dir = FORWARD if left_speed >= 0 else BACKWARD
    r_dir = FORWARD if right_speed >= 0 else BACKWARD
    motor_run(LEFT, l_dir, abs(left_speed))
    motor_run(RIGHT, r_dir, abs(right_speed))


def read_line_sensor(side):
    """Read LEFT (0 -> P13) or RIGHT (1 -> P14) IR line sensor. Returns 0 for black line, 1 for white floor."""
    if side == LEFT:
        return pin13.read_digital()
    if side == RIGHT:
        return pin14.read_digital()
    raise ValueError("side must be LEFT (0) or RIGHT (1)")


def read_line_sensors():
    """Return (left, right) tuple from P13 and P14 (0 = black line, 1 = white surface)."""
    return (pin13.read_digital(), pin14.read_digital())


def read_ultrasonic_distance(max_cm=400):
    """Trigger HC-SR04 on P1 and measure echo on P2. Returns distance in cm (1 decimal) or -1 on timeout."""
    timeout_us = int(_clamp(max_cm, 2, 500) * 60) + 2000
    pin1.write_digital(0)
    utime.sleep_us(2)
    pin1.write_digital(1)
    utime.sleep_us(10)
    pin1.write_digital(0)
    pulse_us = machine.time_pulse_us(pin2, 1, timeout_us)
    if pulse_us < 0:
        return -1
    dist_cm = round(pulse_us / 58.3, 1)
    if dist_cm > max_cm:
        return -1
    return dist_cm


def set_headlights(side, state):
    """Turn LEFT (P8), RIGHT (P12), or BOTH front red headlights ON (1) or OFF (0)."""
    val = 1 if state else 0
    if side == LEFT:
        pin8.write_digital(val)
    elif side == RIGHT:
        pin12.write_digital(val)
    elif side == BOTH:
        pin8.write_digital(val)
        pin12.write_digital(val)
    else:
        raise ValueError("side must be LEFT (0), RIGHT (1), or BOTH (2)")


def set_rgb_lights(index, r, g, b):
    """Set one RGB underglow LED (index 0..3) or ALL (-1) on P15 and immediately update."""
    color = (_clamp(r, 0, 255), _clamp(g, 0, 255), _clamp(b, 0, 255))
    if index == ALL:
        for i in range(4):
            _rgb[i] = color
    else:
        idx = int(index)
        if idx < 0 or idx > 3:
            raise ValueError("RGB index must be 0..3 or ALL (-1)")
        _rgb[idx] = color
    _rgb.show()


def set_all_rgb(r, g, b):
    """Set all four RGB underglow LEDs on P15 to (r, g, b)."""
    set_rgb_lights(ALL, r, g, b)


def clear_rgb():
    """Turn off all four RGB underglow LEDs on P15."""
    _rgb.clear()


def play_buzzer(frequency, duration_ms=200, wait=True):
    """Drive Maqueen onboard passive buzzer directly via PWM on P0 (requires P0 buzzer switch ON)."""
    freq = int(frequency)
    if freq <= 0:
        stop_buzzer()
        return
    period_us = max(256, int(1000000 // freq))
    # Initialize PWM mode before setting period for 100% compatibility with physical micro:bit V2 CODAL
    pin0.write_analog(512)
    pin0.set_analog_period_microseconds(period_us)
    if duration_ms > 0 and wait:
        sleep(duration_ms)
        stop_buzzer()


def stop_buzzer():
    """Stop PWM output on P0 passive buzzer."""
    pin0.write_analog(0)


def set_servo_angle(servo, angle):
    """Set Servo S1 (0 -> reg 0x14) or S2 (1 -> reg 0x15) angle in degrees (0..180)."""
    deg = _clamp(angle, 0, 180)
    if servo == S1:
        i2c.write(I2C_ADDR, bytearray([REG_SERVO_S1, deg]))
    elif servo == S2:
        i2c.write(I2C_ADDR, bytearray([REG_SERVO_S2, deg]))
    else:
        raise ValueError("servo must be S1 (0) or S2 (1)")


def read_ir(timeout_ms=200):
    """Decode one 32-bit NEC IR frame on P16 using machine.time_pulse_us. Returns command byte (0..255) or None."""
    timeout_us = max(15000, int(timeout_ms) * 1000)
    pin16.read_digital()
    leader_low = machine.time_pulse_us(pin16, 0, timeout_us)
    if leader_low < 7000 or leader_low > 11000:
        return None
    leader_high = machine.time_pulse_us(pin16, 1, 10000)
    if leader_high < 3500 or leader_high > 5500:
        return None

    data = bytearray(4)
    for byte_idx in range(4):
        val = 0
        for bit_idx in range(8):
            space_us = machine.time_pulse_us(pin16, 1, 5000)
            if space_us < 0:
                return None
            if space_us > 1100:
                val |= (1 << bit_idx)
        data[byte_idx] = val

    # Validate inverted command byte
    if (data[2] ^ data[3]) != 0xFF:
        return None
    return data[2]


def read_version():
    """Read firmware version string from Maqueen coprocessor 0x10 (reg 0x32/0x33)."""
    i2c.write(I2C_ADDR, bytearray([REG_VERSION_LEN]))
    length = i2c.read(I2C_ADDR, 1)[0]
    if length <= 0 or length > 32:
        return ""
    i2c.write(I2C_ADDR, bytearray([REG_VERSION_DATA]))
    return i2c.read(I2C_ADDR, length).decode("utf-8")
`;

export const BUILTIN_PY_MODULES: Record<string, string> = {
  '_sim_runtime.py': SIM_RUNTIME_PY,
  '_sim_utime.py': UTIME_PY,
  '_sim_machine.py': MACHINE_PY,
  'neopixel.py': NEOPIXEL_PY,
  'radio.py': RADIO_PY,
  'music.py': MUSIC_PY,
  'microbit.py': MICROBIT_PY,
  'maqueen.py': MAQUEEN_PY,
};
