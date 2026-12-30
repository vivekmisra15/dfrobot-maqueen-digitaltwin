import { Compass, Mic, Radio, Sun, Thermometer, Vibrate } from 'lucide-react';
import { useState } from 'react';
import { useSimulatorStore } from '../../store/useSimulatorStore';

export function SensorControlPanel() {
  const sensors = useSimulatorStore((s) => s.sensorValues);
  const setSensorValue = useSimulatorStore((s) => s.setSensorValue);
  const triggerShake = useSimulatorStore((s) => s.triggerShake);
  const injectRadio = useSimulatorStore((s) => s.injectRadio);
  const radioOn = useSimulatorStore((s) => s.snapshot?.microbit.radioOn ?? false);
  const liveCompass = useSimulatorStore((s) => s.snapshot?.microbit.compassHeading ?? 90);
  const isCompassAuto = sensors.compassHeading < 0;

  const [radioMsg, setRadioMsg] = useState('HELLO');

  const applyTiltPreset = (x: number, y: number, z: number) => {
    setSensorValue('accelX', x);
    setSensorValue('accelY', y);
    setSensorValue('accelZ', z);
  };

  return (
    <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold uppercase tracking-wider text-slate-400">
          micro:bit V2 Environment Sensors
        </span>
        <button
          type="button"
          onClick={triggerShake}
          className="flex items-center gap-1 rounded bg-amber-500/20 px-2 py-1 font-medium text-amber-300 ring-1 ring-amber-500/40 transition hover:bg-amber-500/30"
        >
          <Vibrate className="h-3.5 w-3.5" />
          Shake
        </button>
      </div>

      {/* Quick orientation presets */}
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => applyTiltPreset(0, 0, -1024)}
          className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700"
        >
          Face Up
        </button>
        <button
          type="button"
          onClick={() => applyTiltPreset(-700, 0, -700)}
          className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700"
        >
          Tilt Left
        </button>
        <button
          type="button"
          onClick={() => applyTiltPreset(700, 0, -700)}
          className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700"
        >
          Tilt Right
        </button>
        <button
          type="button"
          onClick={() => applyTiltPreset(0, -700, -700)}
          className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700"
        >
          Tilt Forward
        </button>
      </div>

      {/* Accelerometer X / Y / Z */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['accelX', 'Accel X', sensors.accelX],
            ['accelY', 'Accel Y', sensors.accelY],
            ['accelZ', 'Accel Z', sensors.accelZ],
          ] as const
        ).map(([key, label, val]) => (
          <label key={key} className="flex flex-col gap-1">
            <span className="flex justify-between text-[11px] text-slate-400">
              <span>{label}</span>
              <span className="font-mono text-slate-200">{val}</span>
            </span>
            <input
              type="range"
              min={-2000}
              max={2000}
              step={20}
              value={val}
              onChange={(e) => setSensorValue(key, Number(e.target.value))}
              className="accent-sky-400"
            />
          </label>
        ))}
      </div>

      {/* Compass, Temp, Light, Mic */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1">
              <Compass className="h-3.5 w-3.5 text-sky-400" /> Compass
            </span>
            <span className="flex items-center gap-1">
              <span className="font-mono text-slate-200">
                {isCompassAuto ? `${liveCompass}°` : `${sensors.compassHeading}°`}
              </span>
              {isCompassAuto ? (
                <span className="rounded bg-emerald-500/15 px-1 text-[9px] font-semibold text-emerald-300">
                  Arena
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setSensorValue('compassHeading', -1)}
                  className="rounded bg-slate-800 px-1 text-[9px] text-sky-300 hover:bg-slate-700"
                >
                  Auto
                </button>
              )}
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={359}
            value={isCompassAuto ? liveCompass : sensors.compassHeading}
            onChange={(e) => setSensorValue('compassHeading', Number(e.target.value))}
            className="accent-sky-400"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1">
              <Thermometer className="h-3.5 w-3.5 text-orange-400" /> Temp
            </span>
            <span className="font-mono text-slate-200">{sensors.temperature}°C</span>
          </span>
          <input
            type="range"
            min={-5}
            max={50}
            value={sensors.temperature}
            onChange={(e) => setSensorValue('temperature', Number(e.target.value))}
            className="accent-orange-400"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1">
              <Sun className="h-3.5 w-3.5 text-amber-300" /> Light
            </span>
            <span className="font-mono text-slate-200">{sensors.lightLevel}</span>
          </span>
          <input
            type="range"
            min={0}
            max={255}
            value={sensors.lightLevel}
            onChange={(e) => setSensorValue('lightLevel', Number(e.target.value))}
            className="accent-amber-300"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1">
              <Mic className="h-3.5 w-3.5 text-emerald-400" /> Sound
            </span>
            <span className="font-mono text-slate-200">{sensors.soundLevel}</span>
          </span>
          <input
            type="range"
            min={0}
            max={255}
            value={sensors.soundLevel}
            onChange={(e) => setSensorValue('soundLevel', Number(e.target.value))}
            className="accent-emerald-400"
          />
        </label>
      </div>

      {/* Virtual Radio Packet Injector */}
      <div className="flex items-center gap-1.5 border-t border-slate-800 pt-2">
        <Radio className={`h-3.5 w-3.5 ${radioOn ? 'text-sky-400' : 'text-slate-500'}`} />
        <input
          type="text"
          value={radioMsg}
          onChange={(e) => setRadioMsg(e.target.value)}
          placeholder="Radio message..."
          className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 outline-none focus:border-sky-500"
        />
        <button
          type="button"
          disabled={!radioOn}
          onClick={() => injectRadio(radioMsg)}
          className="rounded bg-sky-600 px-2.5 py-1 font-medium text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
        >
          Send RF
        </button>
      </div>
    </div>
  );
}
