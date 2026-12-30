import type { TelemetryPoint } from '../../sim/runtime/RuntimeProtocol';

/**
 * Build an SVG path (`M ... L ...`) that cleanly breaks into separate subpaths
 * whenever a sample is `null` (e.g., HC-SR04 No Echo / detached), avoiding fake
 * bridge lines across missing sensor data.
 */
function buildPathWithGaps(
  points: TelemetryPoint[],
  width: number,
  height: number,
  valueFn: (p: TelemetryPoint) => number | null,
  minVal: number,
  maxVal: number,
  yOffsetPx = 0
): string {
  if (points.length < 2) return '';
  const range = Math.max(1e-6, maxVal - minVal);
  const parts: string[] = [];
  let inSegment = false;

  for (let i = 0; i < points.length; i++) {
    const v = valueFn(points[i]);
    if (v === null) {
      inSegment = false;
      continue;
    }
    const x = (i / (points.length - 1)) * width;
    const norm = Math.max(0, Math.min(1, (v - minVal) / range));
    const y = Math.max(1, Math.min(height - 1, height - norm * height + yOffsetPx));
    parts.push(`${inSegment ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`);
    inSegment = true;
  }
  return parts.join(' ');
}

/**
 * Lightweight real-time SVG telemetry strip charts for Left/Right Motors
 * (Commanded PWM vs. Actual Wheel Speed) and Live Sensors (Ultrasonic + P13/P14 Line).
 */
export function TelemetryPanel({ telemetry }: { telemetry: TelemetryPoint[] }) {
  if (telemetry.length < 2) {
    return (
      <div className="py-6 text-center text-slate-500">
        Run a program to stream live Left/Right Motor PWM, wheel speed, ultrasonic, and line-sensor traces here.
      </div>
    );
  }

  const latest = telemetry[telemetry.length - 1];
  const W = 420;
  const H1 = 74;
  const H2 = 62;

  const leftPwmPath = buildPathWithGaps(telemetry, W, H1, (p) => p.leftPwm, -260, 260, -0.8);
  const rightPwmPath = buildPathWithGaps(telemetry, W, H1, (p) => p.rightPwm, -260, 260, 0.8);
  // Scale wheel speed (-30..+30 cm/s) onto same visual range as PWM (-260..+260) for direct lag comparison
  const leftSpdPath = buildPathWithGaps(telemetry, W, H1, (p) => p.leftSpeedCmS * 8.5, -260, 260, -0.8);
  const rightSpdPath = buildPathWithGaps(telemetry, W, H1, (p) => p.rightSpeedCmS * 8.5, -260, 260, 0.8);

  const usMax = Math.max(
    60,
    ...telemetry.map((p) => (p.ultrasonicCm !== null ? Math.min(200, p.ultrasonicCm) : 0))
  );
  const usPath = buildPathWithGaps(
    telemetry,
    W,
    H2,
    (p) => (p.ultrasonicCm !== null ? Math.min(usMax, p.ultrasonicCm) : null),
    0,
    usMax
  );
  const lineLPath = buildPathWithGaps(telemetry, W, H2, (p) => (p.lineLeft === 0 ? 1 : 0), -0.2, 2.4);
  const lineRPath = buildPathWithGaps(telemetry, W, H2, (p) => (p.lineRight === 0 ? 2.2 : 1.2), -0.2, 2.4);

  return (
    <div className="space-y-2.5 text-[11px]">
      {/* Motor PWM & Actual Speed Chart */}
      <div className="rounded-md border border-slate-800 bg-slate-900/70 p-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-300">
            Motors: Commanded PWM vs. Actual Wheel Speed
          </span>
          <div className="flex items-center gap-2.5 text-[10px]">
            <span className="text-emerald-400">
              L PWM {latest.leftPwm} ({latest.leftSpeedCmS.toFixed(1)} cm/s)
            </span>
            <span className="text-sky-400">
              R PWM {latest.rightPwm} ({latest.rightSpeedCmS.toFixed(1)} cm/s)
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${W} ${H1}`} className="h-20 w-full rounded bg-slate-950">
          <line x1={0} y1={H1 / 2} x2={W} y2={H1 / 2} stroke="#334155" strokeDasharray="4 3" strokeWidth="1" />
          {leftPwmPath && <path fill="none" stroke="#10b981" strokeWidth="1.8" d={leftPwmPath} />}
          {rightPwmPath && <path fill="none" stroke="#38bdf8" strokeWidth="1.8" opacity="0.9" d={rightPwmPath} />}
          {leftSpdPath && <path fill="none" stroke="#6ee7b7" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.75" d={leftSpdPath} />}
          {rightSpdPath && <path fill="none" stroke="#7dd3fc" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.75" d={rightSpdPath} />}
        </svg>
        <div className="mt-1 flex justify-between text-[9px] text-slate-500">
          <span>Solid = Commanded PWM · Dashed = Actual Wheel Speed (try Realistic mode to see inertia lag!)</span>
          <span>Window: {((latest.simTimeMs - telemetry[0].simTimeMs) / 1000).toFixed(1)}s</span>
        </div>
      </div>

      {/* Sensors: Ultrasonic & Line Sensors */}
      <div className="rounded-md border border-slate-800 bg-slate-900/70 p-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-300">
            Sensors: HC-SR04 Distance &amp; Line Triggers (P13/P14)
          </span>
          <div className="flex items-center gap-2.5 text-[10px]">
            <span className="text-amber-300">
              SR04: {latest.ultrasonicCm !== null ? `${latest.ultrasonicCm.toFixed(1)} cm` : 'No Echo'}
            </span>
            <span className="text-violet-300">
              L={latest.lineLeft} R={latest.lineRight}
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${W} ${H2}`} className="h-16 w-full rounded bg-slate-950">
          {usPath && <path fill="none" stroke="#fbbf24" strokeWidth="1.8" d={usPath} />}
          {lineLPath && <path fill="none" stroke="#c084fc" strokeWidth="1.3" opacity="0.8" d={lineLPath} />}
          {lineRPath && <path fill="none" stroke="#f472b6" strokeWidth="1.3" opacity="0.8" d={lineRPath} />}
        </svg>
        <div className="mt-1 flex justify-between text-[9px] text-slate-500">
          <span>Amber = Ultrasonic (0–{Math.round(usMax)} cm; gaps = No Echo) · Purple/Pink = P13/P14 Trigger</span>
          <span>{telemetry.length} samples</span>
        </div>
      </div>
    </div>
  );
}
