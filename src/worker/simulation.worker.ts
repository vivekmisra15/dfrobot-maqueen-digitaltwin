/// <reference lib="webworker" />
import micropythonWasmUrl from '@micropython/micropython-webassembly-pyscript/micropython.wasm?url';
import type { HardwareConfig } from '../sim/hal/BoardProfiles';
import type { PhysicsMode } from '../sim/physics/CalibrationProfiles';
import { SimulationEngine } from '../sim/SimulationEngine';
import {
  RUN_STATE,
  SAB_SLOTS,
  type SensorSourceMode,
  type WorkerCommand,
  type WorkerEvent,
} from '../sim/runtime/RuntimeProtocol';
import type { WorldSceneDefinition } from '../sim/world/WorldScene';
import { WorldMutationBus } from '../sim/world/WorldMutationBus';

const ctx: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;

let controlView: Int32Array | null = null;
let worldMutationBus: WorldMutationBus | null = null;
let engine: SimulationEngine | null = null;
let isRunning = false;
let activeRunId = 0;

function post(event: WorkerEvent): void {
  ctx.postMessage(event);
}

function createEngine(
  sab: SharedArrayBuffer | null,
  worldMutationSab?: SharedArrayBuffer | null,
  customWasmUrl?: string,
  hardwareConfig?: HardwareConfig,
  arenaScene?: WorldSceneDefinition,
  physicsMode?: PhysicsMode,
  sensorSourceMode?: SensorSourceMode
): void {
  controlView = sab ? new Int32Array(sab) : null;
  worldMutationBus = worldMutationSab ? new WorldMutationBus(worldMutationSab) : null;
  engine = new SimulationEngine({
    controlView,
    worldMutationBus,
    hardwareConfig,
    arenaScene,
    physicsMode,
    sensorSourceMode,
    headless: false,
    wasmUrl: customWasmUrl ?? micropythonWasmUrl,
    onSnapshot: (snapshot) => post({ type: 'snapshot', runId: activeRunId, snapshot }),
    onConsole: (entries) => post({ type: 'console', runId: activeRunId, entries }),
    onAudio: (command) => post({ type: 'audio', runId: activeRunId, command }),
    onStatus: (status, errorMessage) =>
      post({ type: 'status', runId: activeRunId, status, errorMessage }),
  });
}

ctx.onmessage = async (event: MessageEvent<WorkerCommand>) => {
  const cmd = event.data;

  switch (cmd.type) {
    case 'init': {
      createEngine(
        cmd.sab,
        cmd.worldMutationSab,
        cmd.wasmUrl,
        cmd.hardwareConfig,
        cmd.arenaScene,
        cmd.physicsMode,
        cmd.sensorSourceMode
      );
      post({ type: 'ready', sabEnabled: cmd.sab !== null });
      engine?.publishSnapshot();
      break;
    }

    case 'set_hardware_config': {
      engine?.setHardwareConfig(cmd.hardwareConfig);
      break;
    }

    case 'set_arena': {
      worldMutationBus?.clear();
      engine?.setArenaScene(cmd.arenaScene, cmd.resetRobot ?? true);
      break;
    }

    case 'mutate_world': {
      engine?.applyWorldMutation(cmd.mutation);
      break;
    }

    case 'set_physics_mode': {
      engine?.setPhysicsMode(cmd.physicsMode);
      break;
    }

    case 'set_sensor_source_mode': {
      engine?.setSensorSourceMode(cmd.sensorSourceMode);
      break;
    }

    case 'reset_pose': {
      engine?.resetPose();
      break;
    }

    case 'publish_snapshot': {
      engine?.publishSnapshot();
      break;
    }

    case 'run': {
      if (!engine || isRunning) return;
      isRunning = true;
      activeRunId = cmd.runId;
      engine.setHardwareConfig(cmd.hardwareConfig);
      if (cmd.arenaScene) {
        engine.setArenaScene(cmd.arenaScene);
      }
      if (cmd.physicsMode) {
        engine.setPhysicsMode(cmd.physicsMode);
      }
      if (cmd.sensorSourceMode) {
        engine.setSensorSourceMode(cmd.sensorSourceMode);
      }
      if (controlView) {
        Atomics.store(controlView, SAB_SLOTS.SPEED_PERCENT, cmd.speedPercent);
        Atomics.store(
          controlView,
          SAB_SLOTS.RUN_STATE,
          cmd.startPaused ? RUN_STATE.PAUSED : RUN_STATE.RUNNING
        );
      }
      try {
        await engine.run(cmd.files, cmd.entryFile);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        post({ type: 'status', runId: activeRunId, status: 'error', errorMessage: msg });
      } finally {
        isRunning = false;
        if (controlView) {
          Atomics.store(controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.IDLE);
        }
      }
      break;
    }

    case 'reset': {
      if (!engine || isRunning) return;
      engine.reset();
      break;
    }

    case 'inject_radio': {
      engine?.microbit.injectRadioMessage(cmd.message);
      engine?.publishSnapshot();
      break;
    }

    case 'trigger_ir': {
      if (engine) {
        engine.maqueen.triggerNECIrCode(cmd.code, engine.clock.getTimeUs());
        engine.publishSnapshot();
      }
      break;
    }

    case 'set_input_fallback': {
      engine?.microbit.setLocalInput(cmd.slot, cmd.value);
      engine?.publishSnapshot();
      break;
    }
  }
};
