import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useSimulatorStore } from '../../store/useSimulatorStore';

/**
 * Interactive BBC micro:bit V2 hardware visualization (SVG).
 * Shows real-time 5x5 LED matrix brightness (0..9), tactile Buttons A & B,
 * capacitive gold Touch Logo, V2 Speaker activity, and touchable P0/P1/P2 edge pads.
 */
export function MicrobitV2Board() {
  const snapshot = useSimulatorStore((s) => s.snapshot);
  const setButton = useSimulatorStore((s) => s.setButton);
  const setPinTouch = useSimulatorStore((s) => s.setPinTouch);

  const [pressedLocal, setPressedLocal] = useState({ a: false, b: false, logo: false });
  const [pinTouchedLocal, setPinTouchedLocal] = useState({ 0: false, 1: false, 2: false });

  const mb = snapshot?.microbit;
  const pixels = mb?.displayPixels ?? new Array<number>(25).fill(0);
  const displayOn = mb?.displayOn ?? true;
  const speakerOn = mb?.speakerOn ?? true;
  const activeFreq = mb?.speakerActiveFreqHz ?? 0;

  const handleBtn = (which: 'a' | 'b' | 'logo', down: boolean) => {
    setPressedLocal((prev) => ({ ...prev, [which]: down }));
    setButton(which, down);
  };

  const handlePinTouch = (pin: 0 | 1 | 2, down: boolean) => {
    setPinTouchedLocal((prev) => ({ ...prev, [pin]: down }));
    setPinTouch(pin, down);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-full max-w-[340px] select-none">
        <svg viewBox="0 0 340 280" className="h-auto w-full drop-shadow-2xl">
          <defs>
            <linearGradient id="pcbGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e2430" />
              <stop offset="100%" stopColor="#11161f" />
            </linearGradient>
            <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
            <filter id="ledGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Main PCB */}
          <rect
            x="10"
            y="10"
            width="320"
            height="260"
            rx="22"
            fill="url(#pcbGrad)"
            stroke="#334155"
            strokeWidth="2.5"
          />

          {/* Decorative diagonal accent stripe */}
          <path d="M 28 12 L 100 12 L 12 96 L 12 32 Q 12 12 28 12 Z" fill="#0ea5e9" opacity="0.22" />

          {/* Top-left V2 label & Radio indicator */}
          <text x="26" y="34" fill="#94a3b8" fontSize="11" fontWeight="700" fontFamily="monospace">
            BBC micro:bit V2
          </text>
          {mb?.radioOn && (
            <g transform="translate(260, 22)">
              <rect width="54" height="18" rx="9" fill="#0284c7" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="1" />
              <text x="27" y="12.5" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontWeight="700">
                RF G{mb.radioGroup}
              </text>
            </g>
          )}

          {/* Gold Capacitive Touch Logo (interactive) */}
          <g
            className="cursor-pointer"
            onPointerDown={() => handleBtn('logo', true)}
            onPointerUp={() => handleBtn('logo', false)}
            onPointerCancel={() => pressedLocal.logo && handleBtn('logo', false)}
            onPointerLeave={() => pressedLocal.logo && handleBtn('logo', false)}
          >
            <rect
              x="138"
              y="22"
              width="64"
              height="28"
              rx="14"
              fill={pressedLocal.logo ? '#fde047' : 'url(#goldGrad)'}
              stroke={pressedLocal.logo ? '#ffffff' : '#fef08a'}
              strokeWidth={pressedLocal.logo ? '2.5' : '1.2'}
            />
            <circle cx="156" cy="36" r="5" fill="#11161f" />
            <circle cx="184" cy="36" r="5" fill="#11161f" />
            <title>Touch Logo (pin_logo) — click and hold</title>
          </g>

          {/* 5x5 LED Matrix */}
          <rect
            x="104"
            y="62"
            width="132"
            height="132"
            rx="10"
            fill="#0b0f17"
            stroke="#1e293b"
            strokeWidth="1.5"
          />
          {pixels.map((brightness, idx) => {
            const x = idx % 5;
            const y = Math.floor(idx / 5);
            const cx = 122 + x * 24;
            const cy = 80 + y * 24;
            const effective = displayOn ? brightness : 0;
            const alpha = effective / 9;
            return (
              <g key={idx}>
                <rect
                  x={cx - 5}
                  y={cy - 7}
                  width="10"
                  height="14"
                  rx="2.5"
                  fill="#1f2937"
                />
                {effective > 0 && (
                  <rect
                    x={cx - 5}
                    y={cy - 7}
                    width="10"
                    height="14"
                    rx="2.5"
                    fill="#ff2d2d"
                    opacity={0.25 + alpha * 0.75}
                    filter="url(#ledGlow)"
                  />
                )}
              </g>
            );
          })}

          {/* Button A (interactive) */}
          <g
            className="cursor-pointer"
            onPointerDown={() => handleBtn('a', true)}
            onPointerUp={() => handleBtn('a', false)}
            onPointerCancel={() => pressedLocal.a && handleBtn('a', false)}
            onPointerLeave={() => pressedLocal.a && handleBtn('a', false)}
          >
            <rect
              x="28"
              y="102"
              width="52"
              height="52"
              rx="10"
              fill="#0f172a"
              stroke={pressedLocal.a ? '#38bdf8' : '#475569'}
              strokeWidth="2"
            />
            <circle
              cx="54"
              cy="128"
              r="14"
              fill={pressedLocal.a ? '#38bdf8' : '#1e293b'}
              stroke="#64748b"
              strokeWidth="2"
            />
            <text
              x="54"
              y="172"
              textAnchor="middle"
              fill="#e2e8f0"
              fontSize="14"
              fontWeight="700"
              fontFamily="monospace"
            >
              A
            </text>
            <title>Button A — click and hold</title>
          </g>

          {/* Button B (interactive) */}
          <g
            className="cursor-pointer"
            onPointerDown={() => handleBtn('b', true)}
            onPointerUp={() => handleBtn('b', false)}
            onPointerCancel={() => pressedLocal.b && handleBtn('b', false)}
            onPointerLeave={() => pressedLocal.b && handleBtn('b', false)}
          >
            <rect
              x="260"
              y="102"
              width="52"
              height="52"
              rx="10"
              fill="#0f172a"
              stroke={pressedLocal.b ? '#38bdf8' : '#475569'}
              strokeWidth="2"
            />
            <circle
              cx="286"
              cy="128"
              r="14"
              fill={pressedLocal.b ? '#38bdf8' : '#1e293b'}
              stroke="#64748b"
              strokeWidth="2"
            />
            <text
              x="286"
              y="172"
              textAnchor="middle"
              fill="#e2e8f0"
              fontSize="14"
              fontWeight="700"
              fontFamily="monospace"
            >
              B
            </text>
            <title>Button B — click and hold</title>
          </g>

          {/* Bottom Edge Connector Gold Pads: P0, P1, P2, 3V, GND */}
          {(['0', '1', '2', '3V', 'GND'] as const).map((label, i) => {
            const cx = 48 + i * 61;
            const isTouchPin = label === '0' || label === '1' || label === '2';
            const pinNum = isTouchPin ? (Number(label) as 0 | 1 | 2) : null;
            const pinState = pinNum !== null ? mb?.pins[pinNum] : undefined;
            const isTouched = pinNum !== null ? pinTouchedLocal[pinNum] : false;
            const isHigh = pinState && (pinState.digitalValue === 1 || pinState.analogValue > 0);
            return (
              <g
                key={label}
                className={isTouchPin ? 'cursor-pointer' : undefined}
                onPointerDown={pinNum !== null ? () => handlePinTouch(pinNum, true) : undefined}
                onPointerUp={pinNum !== null ? () => handlePinTouch(pinNum, false) : undefined}
                onPointerCancel={
                  pinNum !== null && isTouched ? () => handlePinTouch(pinNum, false) : undefined
                }
                onPointerLeave={
                  pinNum !== null && isTouched ? () => handlePinTouch(pinNum, false) : undefined
                }
              >
                <rect
                  x={cx - 19}
                  y="214"
                  width="38"
                  height="55"
                  rx="6"
                  fill={isTouched ? '#fef08a' : 'url(#goldGrad)'}
                  stroke={isHigh ? '#38bdf8' : '#854d0e'}
                  strokeWidth={isHigh ? '2.5' : '1'}
                />
                <circle cx={cx} cy="245" r="10" fill="#0f172a" stroke="#713f12" strokeWidth="1.5" />
                <text
                  x={cx}
                  y="228"
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {label}
                </text>
                <title>
                  {isTouchPin
                    ? `Pin P${label} — click to simulate touch (${pinState?.mode ?? 'unused'})`
                    : `${label} Power Rail`}
                </title>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Onboard V2 Speaker & Display status bar */}
      <div className="flex w-full max-w-[340px] items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          {speakerOn ? (
            <Volume2
              className={`h-4 w-4 ${activeFreq > 0 ? 'animate-pulse text-emerald-400' : 'text-slate-400'}`}
            />
          ) : (
            <VolumeX className="h-4 w-4 text-slate-500" />
          )}
          <span className="font-medium text-slate-300">V2 Speaker:</span>
          {activeFreq > 0 ? (
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-emerald-300">
              {activeFreq} Hz
            </span>
          ) : (
            <span className="text-slate-500">{speakerOn ? 'Ready' : 'Off'}</span>
          )}
        </div>
        <div className="text-slate-400">
          Matrix:{' '}
          <span className={displayOn ? 'text-rose-400' : 'text-slate-500'}>
            {displayOn ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>
    </div>
  );
}
