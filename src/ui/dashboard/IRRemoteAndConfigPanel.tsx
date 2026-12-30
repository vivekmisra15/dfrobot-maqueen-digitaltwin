import { AlertTriangle, RadioReceiver, SlidersHorizontal } from 'lucide-react';
import {
  detectHardwareConfigConflicts,
  DFROBOT_IR_REMOTE_KEYS,
  type GravityDeviceType,
} from '../../sim/hal/BoardProfiles';
import { useSimulatorStore } from '../../store/useSimulatorStore';

const EXPANSION_OPTIONS: Array<{ value: GravityDeviceType; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'digital_in', label: 'Digital Input (Switch)' },
  { value: 'digital_out', label: 'Digital Output (LED)' },
  { value: 'analog_in', label: 'Analog Input (Potentiometer)' },
  { value: 'pwm_out', label: 'PWM Output' },
];

export function IRRemoteAndConfigPanel() {
  const hardwareConfig = useSimulatorStore((s) => s.hardwareConfig);
  const maqueenInputs = useSimulatorStore((s) => s.maqueenInputs);
  const snapshot = useSimulatorStore((s) => s.snapshot);
  const pressIrRemote = useSimulatorStore((s) => s.pressIrRemote);
  const updateHardwareConfig = useSimulatorStore((s) => s.updateHardwareConfig);
  const setExpansionDevice = useSimulatorStore((s) => s.setExpansionDevice);
  const setExternalI2CEnabled = useSimulatorStore((s) => s.setExternalI2CEnabled);
  const setExpansionInput = useSimulatorStore((s) => s.setExpansionInput);

  const expStates = snapshot?.maqueen.expansionStates;
  const conflicts = detectHardwareConfigConflicts(hardwareConfig);

  return (
    <div className="space-y-3 text-xs">
      {/* Virtual 21-Key DFRobot NEC IR Remote */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-violet-300">
            <RadioReceiver className="h-3.5 w-3.5" />
            DFRobot NEC IR Remote (P16)
          </span>
          <span className="font-mono text-[10px] text-slate-500">38 kHz NEC</span>
        </div>

        <div className="mx-auto grid max-w-[240px] grid-cols-3 gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950 p-2.5">
          {DFROBOT_IR_REMOTE_KEYS.map((key) => {
            const isPower = key.code === 0x00;
            const isNav = [0x01, 0x04, 0x05, 0x06, 0x08, 0x09, 0x0a].includes(key.code);
            return (
              <button
                key={key.code}
                type="button"
                onClick={() => pressIrRemote(key.code)}
                title={`${key.label} — NEC code 0x${key.code.toString(16).padStart(2, '0').toUpperCase()} (${key.code})`}
                className={`rounded-md px-2 py-1.5 font-mono text-[11px] font-bold transition active:scale-95 ${
                  isPower
                    ? 'bg-rose-600/80 text-white hover:bg-rose-500'
                    : isNav
                    ? 'bg-sky-600/30 text-sky-200 ring-1 ring-sky-500/40 hover:bg-sky-600/50'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {key.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Configurable Hardware & Gravity Expansion Ports */}
      <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900/75 p-3">
        <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-300">
          <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
          Maqueen 4.2 Hardware &amp; Expansion Config
        </div>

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

        {/* Standard Optional Attachments */}
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['ultrasonicAttached', 'HC-SR04 (P1/P2)'],
              ['buzzerSwitchOn', 'Buzzer Switch (P0)'],
              ['servo1Attached', 'Servo S1 (0x14)'],
              ['servo2Attached', 'Servo S2 (0x15)'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5"
            >
              <span className="text-slate-300">{label}</span>
              <input
                type="checkbox"
                checked={hardwareConfig[key]}
                onChange={(e) => updateHardwareConfig({ [key]: e.target.checked })}
                className="accent-sky-400"
              />
            </label>
          ))}
        </div>

        {/* External Gravity I2C Port */}
        <label className="flex cursor-pointer items-center justify-between rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
          <span className="text-slate-300">
            External Gravity I2C Sensor (<code className="text-amber-300">0x48</code>)
            {expStates?.externalI2CValue !== null && expStates?.externalI2CValue !== undefined && (
              <span className="ml-2 font-mono text-sky-300">
                val={expStates.externalI2CValue}
              </span>
            )}
          </span>
          <input
            type="checkbox"
            checked={hardwareConfig.expansion.externalI2CDevice}
            onChange={(e) => setExternalI2CEnabled(e.target.checked)}
            className="accent-sky-400"
          />
        </label>

        {/* Gravity Expansion Ports P0, P1, P2 */}
        <div className="space-y-1.5 border-t border-slate-800 pt-2">
          <div className="text-[11px] font-semibold text-slate-400">
            Gravity Expansion Ports (P0, P1, P2)
          </div>
          {(
            [
              { pin: 0 as const, key: 'p0' as const, inputVal: maqueenInputs.expP0, state: expStates?.p0 },
              { pin: 1 as const, key: 'p1' as const, inputVal: maqueenInputs.expP1, state: expStates?.p1 },
              { pin: 2 as const, key: 'p2' as const, inputVal: maqueenInputs.expP2, state: expStates?.p2 },
            ]
          ).map(({ pin, key, inputVal, state }) => {
            const devType = hardwareConfig.expansion[key];
            return (
              <div
                key={key}
                className="space-y-1 rounded border border-slate-800 bg-slate-950/70 p-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-sky-300">P{pin}</span>
                  <select
                    value={devType}
                    onChange={(e) => setExpansionDevice(key, e.target.value as GravityDeviceType)}
                    className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none"
                  >
                    {EXPANSION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {devType === 'digital_in' && (
                  <button
                    type="button"
                    onClick={() => setExpansionInput(pin, inputVal ? 0 : 1)}
                    className={`w-full rounded py-1 font-mono text-[11px] font-semibold ${
                      inputVal
                        ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    Switch State: {inputVal ? 'HIGH (1)' : 'LOW (0)'}
                  </button>
                )}

                {devType === 'analog_in' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={1023}
                      value={inputVal}
                      onChange={(e) => setExpansionInput(pin, Number(e.target.value))}
                      className="flex-1 accent-amber-400"
                    />
                    <span className="w-12 text-right font-mono text-[11px] text-amber-300">
                      {inputVal}
                    </span>
                  </div>
                )}

                {devType === 'digital_out' && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">External LED:</span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono font-bold ${
                        state?.value
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {state?.value ? 'ON (1)' : 'OFF (0)'}
                    </span>
                  </div>
                )}

                {devType === 'pwm_out' && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">PWM Output:</span>
                    <span className="font-mono text-sky-300">
                      {state?.value ?? 0} / 1023
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
