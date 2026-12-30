import { AlertTriangle, Bell, BellOff, Radar, RadioReceiver } from 'lucide-react';
import { detectHardwareConfigConflicts } from '../../sim/hal/BoardProfiles';
import { useSimulatorStore } from '../../store/useSimulatorStore';

function rgbCss([r, g, b]: [number, number, number]): string {
  return `rgb(${r}, ${g}, ${b})`;
}

function isRgbLit([r, g, b]: [number, number, number]): boolean {
  return r > 0 || g > 0 || b > 0;
}

function ServoDial({
  label,
  reg,
  angle,
  attached,
}: {
  label: string;
  reg: string;
  angle: number;
  attached: boolean;
}) {
  const rad = ((angle - 90) * Math.PI) / 180;
  const x2 = 28 + Math.sin(rad) * 18;
  const y2 = 30 - Math.cos(rad) * 18;
  return (
    <div
      className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs ${
        attached
          ? 'border-slate-700 bg-slate-900 text-slate-200'
          : 'border-slate-800/80 bg-slate-950/60 text-slate-500 opacity-60'
      }`}
    >
      <svg viewBox="0 0 56 38" className="h-9 w-12 shrink-0">
        <path
          d="M 8 30 A 20 20 0 0 1 48 30"
          fill="none"
          stroke="#334155"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="30"
          x2={x2}
          y2={y2}
          stroke={attached ? '#38bdf8' : '#475569'}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="28" cy="30" r="3.5" fill={attached ? '#f8fafc' : '#475569'} />
      </svg>
      <div className="min-w-0">
        <div className="font-semibold">
          {label} <span className="font-mono text-[10px] text-slate-400">({reg})</span>
        </div>
        <div className="font-mono text-[11px] text-sky-300">
          {attached ? `${angle}°` : 'Detached'}
        </div>
      </div>
    </div>
  );
}

/**
 * Dedicated DFRobot Maqueen Lite 4.2 (ROB0148) Hardware Dashboard.
 * Independently displays every onboard actuator & sensor:
 * Left/Right Motors (I2C 0x10), Left/Right Red Headlights (P8/P12),
 * 4x RGB Underglow LEDs (P15), Passive Buzzer + Physical Switch (P0),
 * Left/Right Line Sensors (P13/P14), HC-SR04 Ultrasonic (P1/P2),
 * Servos S1/S2 (0x14/0x15), and IR Receiver (P16).
 */
export function MaqueenLiteBoard() {
  const snapshot = useSimulatorStore((s) => s.snapshot);
  const hardwareConfig = useSimulatorStore((s) => s.hardwareConfig);
  const sensorSourceMode = useSimulatorStore((s) => s.sensorSourceMode);
  const maqueenInputs = useSimulatorStore((s) => s.maqueenInputs);
  const updateHardwareConfig = useSimulatorStore((s) => s.updateHardwareConfig);
  const setSensorSourceMode = useSimulatorStore((s) => s.setSensorSourceMode);
  const setLineSensor = useSimulatorStore((s) => s.setLineSensor);
  const setUltrasonicCm = useSimulatorStore((s) => s.setUltrasonicCm);

  const mq = snapshot?.maqueen;
  const leftMotor = mq?.leftMotor ?? { direction: 'stopped', pwm: 0, signedSpeed: 0 };
  const rightMotor = mq?.rightMotor ?? { direction: 'stopped', pwm: 0, signedSpeed: 0 };
  const ledL = mq?.headlightLeft ?? 0;
  const ledR = mq?.headlightRight ?? 0;
  const rgbLeds = mq?.rgbLeds ?? [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const buzzerActive = mq?.buzzerActive ?? false;
  const buzzerFreqHz = mq?.buzzerFreqHz ?? 0;
  // Derive conflicts live from hardwareConfig so UI feedback is instant even before next worker tick
  const conflicts = detectHardwareConfigConflicts(hardwareConfig);
  const liveLineLeft = mq?.lineLeft ?? maqueenInputs.lineLeft;
  const liveLineRight = mq?.lineRight ?? maqueenInputs.lineRight;
  const liveUltrasonicCm =
    mq !== undefined ? mq.ultrasonicDistanceCm : maqueenInputs.ultrasonicCm;

  const motorColor = (dir: string) =>
    dir === 'forward'
      ? 'text-emerald-400'
      : dir === 'backward'
      ? 'text-amber-400'
      : 'text-slate-500';

  const motorBarColor = (dir: string) =>
    dir === 'forward'
      ? 'bg-emerald-500'
      : dir === 'backward'
      ? 'bg-amber-500'
      : 'bg-slate-700';

  return (
    <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/75 p-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-400">
            Maqueen Lite 4.2 (ROB0148)
          </h3>
          <p className="text-[11px] text-slate-400">
            I2C <code className="text-amber-300">0x10</code> · GPIO{' '}
            <code className="text-sky-300">P0, P1, P2, P8, P12–P16</code>
          </p>
        </div>

        {/* Interactive Physical P0 Buzzer Slide Switch */}
        <button
          type="button"
          onClick={() => updateHardwareConfig({ buzzerSwitchOn: !hardwareConfig.buzzerSwitchOn })}
          title="Physical PCB Buzzer Slide Switch (P0). Turn OFF to free Gravity P0."
          className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
            hardwareConfig.buzzerSwitchOn
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-slate-700 bg-slate-950 text-slate-400'
          }`}
        >
          {hardwareConfig.buzzerSwitchOn ? (
            <Bell className={`h-3.5 w-3.5 ${buzzerActive ? 'animate-bounce' : ''}`} />
          ) : (
            <BellOff className="h-3.5 w-3.5" />
          )}
          Buzzer P0: {hardwareConfig.buzzerSwitchOn ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Pin-conflict warnings (strict hardware fidelity) */}
      {conflicts.length > 0 && (
        <div className="space-y-1 rounded-md border border-amber-500/40 bg-amber-950/50 p-2 text-[11px] text-amber-200">
          {conflicts.map((c) => (
            <div key={c.pin} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{c.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Top-down Maqueen Lite 4.2 Electronics Board SVG */}
      <div className="flex justify-center">
        <svg viewBox="0 0 320 220" className="h-auto w-full max-w-[320px] select-none">
          <defs>
            <filter id="mqGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Left Headlight Glow Cone (P8) */}
          {ledL > 0 && (
            <polygon
              points="96,38 72,4 120,4"
              fill="#ef4444"
              opacity={0.18 + ledL * 0.35}
            />
          )}
          {/* Right Headlight Glow Cone (P12) */}
          {ledR > 0 && (
            <polygon
              points="224,38 200,4 248,4"
              fill="#ef4444"
              opacity={0.18 + ledR * 0.35}
            />
          )}

          {/* Left Wheel (M1) */}
          <rect
            x="24"
            y="84"
            width="28"
            height="74"
            rx="7"
            fill="#0f172a"
            stroke={
              leftMotor.direction === 'forward'
                ? '#10b981'
                : leftMotor.direction === 'backward'
                ? '#f59e0b'
                : '#475569'
            }
            strokeWidth="2.5"
          />
          <text x="38" y="125" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="700">
            L
          </text>

          {/* Right Wheel (M2) */}
          <rect
            x="268"
            y="84"
            width="28"
            height="74"
            rx="7"
            fill="#0f172a"
            stroke={
              rightMotor.direction === 'forward'
                ? '#10b981'
                : rightMotor.direction === 'backward'
                ? '#f59e0b'
                : '#475569'
            }
            strokeWidth="2.5"
          />
          <text x="282" y="125" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="700">
            R
          </text>

          {/* Chassis Body (ROB0148 Red Accent Shell) */}
          <rect
            x="58"
            y="34"
            width="204"
            height="162"
            rx="26"
            fill="#1e293b"
            stroke="#be123c"
            strokeWidth="2.5"
          />

          {/* HC-SR04 Ultrasonic Module (P1 TRIG / P2 ECHO) */}
          <g opacity={hardwareConfig.ultrasonicAttached ? 1 : 0.3}>
            <rect
              x="116"
              y="22"
              width="88"
              height="24"
              rx="6"
              fill="#0c4a6e"
              stroke="#38bdf8"
              strokeWidth="1.5"
            />
            <circle cx="138" cy="34" r="8" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
            <circle cx="182" cy="34" r="8" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
            <text x="160" y="37" textAnchor="middle" fill="#e0f2fe" fontSize="7.5" fontWeight="700">
              SR04
            </text>
          </g>

          {/* Front Headlights: Left (P8) & Right (P12) */}
          <g>
            <circle
              cx="96"
              cy="44"
              r="8"
              fill={ledL > 0 ? '#ff2a2a' : '#334155'}
              opacity={ledL > 0 ? 0.35 + ledL * 0.65 : 1}
              filter={ledL > 0 ? 'url(#mqGlow)' : undefined}
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <text x="96" y="62" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
              P8
            </text>

            <circle
              cx="224"
              cy="44"
              r="8"
              fill={ledR > 0 ? '#ff2a2a' : '#334155'}
              opacity={ledR > 0 ? 0.35 + ledR * 0.65 : 1}
              filter={ledR > 0 ? 'url(#mqGlow)' : undefined}
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <text x="224" y="62" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
              P12
            </text>
          </g>

          {/* Line Sensors Under Front Chassis: P13 (L) & P14 (R) */}
          <g>
            <rect
              x="128"
              y="58"
              width="24"
              height="16"
              rx="4"
              fill={liveLineLeft === 0 ? '#020617' : '#f8fafc'}
              stroke="#38bdf8"
              strokeWidth="1.5"
            />
            <text
              x="140"
              y="69"
              textAnchor="middle"
              fill={liveLineLeft === 0 ? '#f8fafc' : '#0f172a'}
              fontSize="8.5"
              fontWeight="800"
              fontFamily="monospace"
            >
              {liveLineLeft}
            </text>
            <text x="140" y="84" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
              P13
            </text>

            <rect
              x="168"
              y="58"
              width="24"
              height="16"
              rx="4"
              fill={liveLineRight === 0 ? '#020617' : '#f8fafc'}
              stroke="#38bdf8"
              strokeWidth="1.5"
            />
            <text
              x="180"
              y="69"
              textAnchor="middle"
              fill={liveLineRight === 0 ? '#f8fafc' : '#0f172a'}
              fontSize="8.5"
              fontWeight="800"
              fontFamily="monospace"
            >
              {liveLineRight}
            </text>
            <text x="180" y="84" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
              P14
            </text>
          </g>

          {/* Center micro:bit Slot & Coprocessor Label */}
          <rect
            x="104"
            y="95"
            width="112"
            height="46"
            rx="6"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1.5"
          />
          <text x="160" y="114" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontWeight="700">
            I2C 0x10 Core V4.2
          </text>
          <text x="160" y="129" textAnchor="middle" fill="#64748b" fontSize="8.5" fontFamily="monospace">
            {buzzerActive ? `BUZZER ${buzzerFreqHz} Hz` : 'P0 Buzzer Idle'}
          </text>

          {/* 4x WS2812 RGB Underglow LEDs on P15 (Indices 0, 1, 2, 3) */}
          {(
            [
              { idx: 0, cx: 82, cy: 158 },
              { idx: 1, cx: 132, cy: 174 },
              { idx: 2, cx: 188, cy: 174 },
              { idx: 3, cx: 238, cy: 158 },
            ] as const
          ).map(({ idx, cx, cy }) => {
            const color = rgbLeds[idx];
            const lit = isRgbLit(color);
            return (
              <g key={idx}>
                <circle
                  cx={cx}
                  cy={cy}
                  r="10"
                  fill={lit ? rgbCss(color) : '#0f172a'}
                  stroke={lit ? '#ffffff' : '#475569'}
                  strokeWidth="1.5"
                  filter={lit ? 'url(#mqGlow)' : undefined}
                />
                <text
                  x={cx}
                  y={cy + 3}
                  textAnchor="middle"
                  fill={lit ? '#0f172a' : '#94a3b8'}
                  fontSize="8.5"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {idx}
                </text>
                <title>
                  RGB LED #{idx} (P15): rgb({color[0]}, {color[1]}, {color[2]})
                </title>
              </g>
            );
          })}
          <text x="160" y="211" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
            4× RGB Underglow (P15)
          </text>
        </svg>
      </div>

      {/* Independent Left & Right Motor Gauges */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        {[
          { label: 'Left (0x00)', m: leftMotor },
          { label: 'Right (0x02)', m: rightMotor },
        ].map(({ label, m }) => (
          <div
            key={label}
            className="rounded-md border border-slate-800 bg-slate-950/80 px-2.5 py-2"
          >
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="truncate font-medium text-slate-300">{label}</span>
              <span className={`shrink-0 font-mono font-bold uppercase ${motorColor(m.direction)}`}>
                {m.direction === 'forward' ? 'FWD' : m.direction === 'backward' ? 'REV' : 'STOP'}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-75 ${motorBarColor(m.direction)}`}
                style={{ width: `${Math.round((m.pwm / 255) * 100)}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
              <span>PWM: {m.pwm}/255</span>
              <span>{Math.round((m.pwm / 255) * 100)}%</span>
            </div>
          </div>
        ))}
      </div>

      {/* Servos S1 & S2 */}
      <div className="grid grid-cols-2 gap-2">
        <ServoDial
          label="Servo S1"
          reg="0x14"
          angle={mq?.servo1Angle ?? 90}
          attached={hardwareConfig.servo1Attached}
        />
        <ServoDial
          label="Servo S2"
          reg="0x15"
          angle={mq?.servo2Angle ?? 90}
          attached={hardwareConfig.servo2Attached}
        />
      </div>

      {/* Interactive Sensor Readouts / Manual Bench Controls */}
      <div className="space-y-2.5 rounded-md border border-slate-800 bg-slate-950/70 p-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-300">Line Sensors (P13 / P14)</span>
          <button
            type="button"
            onClick={() =>
              setSensorSourceMode(
                sensorSourceMode === 'live_arena' ? 'manual_bench' : 'live_arena'
              )
            }
            title="Click to switch between Live 2D Arena sensors and Manual Bench sliders"
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
              sensorSourceMode === 'live_arena'
                ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-violet-500/20 text-violet-300 hover:bg-violet-500/30'
            }`}
          >
            {sensorSourceMode === 'live_arena' ? 'Live Arena' : 'Manual Bench'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['left', 'Left (P13)', liveLineLeft, 'right', liveLineRight],
              ['right', 'Right (P14)', liveLineRight, 'left', liveLineLeft],
            ] as const
          ).map(([side, label, liveVal, otherSide, otherLiveVal]) => (
            <button
              key={side}
              type="button"
              onClick={() => {
                if (sensorSourceMode === 'live_arena') {
                  setLineSensor(otherSide, otherLiveVal);
                  setSensorSourceMode('manual_bench');
                }
                setLineSensor(side, liveVal === 0 ? 1 : 0);
              }}
              title={
                sensorSourceMode === 'live_arena'
                  ? 'Driven by 2D Arena floor. Click to switch to Manual Bench override.'
                  : 'Click to toggle Black (0) / White (1)'
              }
              className={`flex items-center justify-between rounded border px-2.5 py-1.5 font-medium transition ${
                liveVal === 0
                  ? 'border-sky-500/50 bg-slate-950 text-white'
                  : 'border-slate-600 bg-slate-200 text-slate-950'
              }`}
            >
              <span>{label}</span>
              <span className="font-mono text-[11px] font-bold">
                {liveVal === 0 ? '0 (BLK)' : '1 (WHT)'}
              </span>
            </button>
          ))}
        </div>

        {/* HC-SR04 Ultrasonic Readout / Manual Bench Slider */}
        <div className="border-t border-slate-800 pt-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 font-semibold text-slate-300">
              <Radar className="h-3.5 w-3.5 text-sky-400" />
              HC-SR04 Ultrasonic (P1/P2)
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-sky-300">
                {!hardwareConfig.ultrasonicAttached
                  ? 'Detached'
                  : liveUltrasonicCm === null
                  ? 'No Echo'
                  : `${liveUltrasonicCm.toFixed(1)} cm`}
              </span>
              {hardwareConfig.ultrasonicAttached && sensorSourceMode === 'manual_bench' && (
                <button
                  type="button"
                  onClick={() =>
                    setUltrasonicCm(maqueenInputs.ultrasonicCm === null ? 35 : null)
                  }
                  className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
                >
                  {maqueenInputs.ultrasonicCm === null ? 'Restore' : 'No Echo'}
                </button>
              )}
            </div>
          </div>
          {hardwareConfig.ultrasonicAttached &&
            sensorSourceMode === 'manual_bench' &&
            maqueenInputs.ultrasonicCm !== null && (
              <input
                type="range"
                min={2}
                max={400}
                step={1}
                value={maqueenInputs.ultrasonicCm}
                onChange={(e) => setUltrasonicCm(Number(e.target.value))}
                className="mt-1.5 w-full accent-sky-400"
              />
            )}
          {hardwareConfig.ultrasonicAttached && sensorSourceMode === 'live_arena' && (
            <p className="mt-1 text-[10px] text-slate-500">
              Sampling live ±15° ultrasonic cone from the 2D Arena.
            </p>
          )}
        </div>

        {/* Last IR code indicator */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-[11px]">
          <span className="flex items-center gap-1 text-slate-400">
            <RadioReceiver className="h-3.5 w-3.5 text-violet-400" />
            IR Receiver (P16 NEC)
          </span>
          <span className="font-mono text-violet-300">
            {mq?.lastIrCode !== null && mq?.lastIrCode !== undefined
              ? `Last: 0x${mq.lastIrCode.toString(16).padStart(2, '0').toUpperCase()} (${mq.lastIrCode})`
              : 'Idle (HIGH)'}
          </span>
        </div>
      </div>
    </div>
  );
}
