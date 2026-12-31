import {
  CirclePlus,
  Compass,
  Download,
  Eraser,
  Gauge,
  MapPin,
  MousePointer2,
  Navigation,
  Paintbrush,
  Radio,
  RotateCcw,
  Route,
  Save,
  Sparkles,
  SquarePlus,
  Trash2,
  Undo2,
  Upload,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MAQUEEN_LITE_V4_2_GEOMETRY } from '../../sim/physics/CalibrationProfiles';
import { thetaRadToCompassDegrees } from '../../sim/physics/DifferentialDrive';
import type { ArenaSnapshot, MaqueenSnapshot } from '../../sim/runtime/RuntimeProtocol';
import { ARENA_PRESETS, sanitizeSceneDefinition } from '../../sim/world/presets';
import { WorldScene, type WorldObstacle } from '../../sim/world/WorldScene';
import { type ArenaTool, useSimulatorStore } from '../../store/useSimulatorStore';
import { Tooltip } from '../common/Tooltip';

interface CanvasTransform {
  offsetX: number;
  offsetY: number;
  scale: number;
}

type DragSession =
  | { kind: 'paint'; lastX: number; lastY: number; color: 0 | 255; widthMm: number }
  | { kind: 'move_obs'; index: number; offsetX: number; offsetY: number; undoPushed: boolean }
  | { kind: 'resize_obs'; index: number; undoPushed: boolean }
  | { kind: 'move_start'; anchorX: number; anchorY: number; undoPushed: boolean };

function buildOffscreenFloorCanvas(
  widthMm: number,
  heightMm: number,
  mmPerPixel: number,
  floorStrokes: ArenaSnapshot['floorStrokes']
): HTMLCanvasElement {
  const tempScene = new WorldScene({
    id: 'render',
    name: 'render',
    description: '',
    widthMm,
    heightMm,
    mmPerPixel,
    startPose: { x: 0, y: 0, thetaRad: 0 },
    obstacles: [],
    floorStrokes,
  });

  const off = document.createElement('canvas');
  off.width = tempScene.gridWidth;
  off.height = tempScene.gridHeight;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const img = ctx.createImageData(tempScene.gridWidth, tempScene.gridHeight);
  const data = img.data;
  const grid = tempScene.floorGrid;

  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    const idx = i * 4;
    if (v < 128) {
      data[idx] = 15;
      data[idx + 1] = 23;
      data[idx + 2] = 42;
      data[idx + 3] = 255;
    } else {
      data[idx] = 248;
      data[idx + 1] = 250;
      data[idx + 2] = 252;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return off;
}

function getResizeHandlePos(obs: WorldObstacle): { x: number; y: number } {
  if (obs.kind === 'rect') {
    return { x: obs.x + obs.width, y: obs.y + obs.height };
  }
  return { x: obs.x + obs.radius, y: obs.y };
}

function hitTestObstacle(obstacles: WorldObstacle[], wx: number, wy: number): number | null {
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    if (obs.kind === 'rect') {
      if (wx >= obs.x && wx <= obs.x + obs.width && wy >= obs.y && wy <= obs.y + obs.height) {
        return i;
      }
    } else {
      if (Math.hypot(wx - obs.x, wy - obs.y) <= obs.radius) {
        return i;
      }
    }
  }
  return null;
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  lengthMm: number,
  widthMm: number,
  wheelAngleRad: number,
  direction: 'forward' | 'backward' | 'stopped'
): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle =
    direction === 'forward'
      ? '#10b981'
      : direction === 'backward'
      ? '#f59e0b'
      : '#475569';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-lengthMm / 2, -widthMm / 2, lengthMm, widthMm, 3.5);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-lengthMm / 2 + 1, -widthMm / 2 + 1, lengthMm - 2, widthMm - 2, 2.5);
  ctx.clip();

  const treadSpacing = 9;
  const phaseMm =
    (((wheelAngleRad * (lengthMm / 2)) % treadSpacing) + treadSpacing) % treadSpacing;
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (
    let tx = -lengthMm / 2 - treadSpacing + phaseMm;
    tx <= lengthMm / 2 + treadSpacing;
    tx += treadSpacing
  ) {
    ctx.beginPath();
    ctx.moveTo(tx, -widthMm / 2 + 1.5);
    ctx.lineTo(tx, widthMm / 2 - 1.5);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawRobot(
  ctx: CanvasRenderingContext2D,
  arena: ArenaSnapshot,
  maqueen: MaqueenSnapshot | undefined
): void {
  const { robot, lineSensors } = arena;
  const geom = MAQUEEN_LITE_V4_2_GEOMETRY;
  const leftMotor = maqueen?.leftMotor ?? { direction: 'stopped', pwm: 0, signedSpeed: 0 };
  const rightMotor = maqueen?.rightMotor ?? { direction: 'stopped', pwm: 0, signedSpeed: 0 };
  const ledL = maqueen?.headlightLeft ?? 0;
  const ledR = maqueen?.headlightRight ?? 0;
  const rgbLeds = maqueen?.rgbLeds ?? [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const ultrasonicAttached = maqueen?.config.ultrasonicAttached ?? true;
  const servo1Attached = maqueen?.config.servo1Attached ?? true;
  const servo1Angle = maqueen?.servo1Angle ?? 90;

  ctx.save();
  ctx.translate(robot.x, robot.y);
  ctx.rotate(robot.thetaRad);

  if (robot.collided) {
    ctx.beginPath();
    ctx.arc(0, 0, geom.collisionRadiusMm + 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const rgbOffsets: Array<[number, number]> = [
    [-26, -24],
    [-34, -10],
    [-34, 10],
    [-26, 24],
  ];
  for (let i = 0; i < 4; i++) {
    const [r, g, b] = rgbLeds[i];
    if (r > 0 || g > 0 || b > 0) {
      const [ox, oy] = rgbOffsets[i];
      const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, 24);
      grad.addColorStop(0, `rgba(${r},${g},${b},0.75)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const drawHeadlightCone = (yOffset: number, intensity: number) => {
    if (intensity <= 0) return;
    const grad = ctx.createLinearGradient(34, yOffset, 125, yOffset);
    grad.addColorStop(0, `rgba(239, 68, 68, ${0.42 * intensity})`);
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(34, yOffset - 3);
    ctx.lineTo(125, yOffset - 22);
    ctx.lineTo(125, yOffset + 22);
    ctx.lineTo(34, yOffset + 3);
    ctx.closePath();
    ctx.fill();
  };
  drawHeadlightCone(-21, ledL);
  drawHeadlightCone(21, ledR);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.roundRect(-41, -38, 84, 78, 16);
  ctx.fill();

  drawWheel(
    ctx,
    -4,
    -geom.trackWidthMm / 2,
    geom.wheelDiameterMm,
    12,
    robot.wheelLeftRad,
    leftMotor.direction
  );
  drawWheel(
    ctx,
    -4,
    geom.trackWidthMm / 2,
    geom.wheelDiameterMm,
    12,
    robot.wheelRightRad,
    rightMotor.direction
  );

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-40, -32, 80, 64, 15);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-24, -18, 36, 36, 5);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -7);
  ctx.lineTo(2, 0);
  ctx.lineTo(-10, 7);
  ctx.stroke();

  if (servo1Attached) {
    ctx.save();
    ctx.translate(-34, -22);
    const armRad = ((servo1Angle - 90) * Math.PI) / 180;
    ctx.rotate(armRad);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, 0);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (ultrasonicAttached) {
    ctx.fillStyle = '#0c4a6e';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(33, -15, 9, 30, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(41, -8, 4.2, 0, Math.PI * 2);
    ctx.arc(41, 8, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawHeadlightBulb = (yPos: number, intensity: number) => {
    ctx.beginPath();
    ctx.arc(32, yPos, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = intensity > 0 ? '#ff2a2a' : '#475569';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  drawHeadlightBulb(-21, ledL);
  drawHeadlightBulb(21, ledR);

  for (let i = 0; i < 4; i++) {
    const [r, g, b] = rgbLeds[i];
    const lit = r > 0 || g > 0 || b > 0;
    const [ox, oy] = rgbOffsets[i];
    ctx.beginPath();
    ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = lit ? `rgb(${r},${g},${b})` : '#334155';
    ctx.fill();
    ctx.strokeStyle = lit ? '#ffffff' : '#64748b';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();

  const drawLineSpot = (pos: { x: number; y: number }, val: 0 | 1) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = val === 0 ? '#020617' : '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = val === 0 ? '#f59e0b' : '#38bdf8';
    ctx.stroke();
    ctx.restore();
  };
  drawLineSpot(lineSensors.leftPos, lineSensors.left);
  drawLineSpot(lineSensors.rightPos, lineSensors.right);
}

const TOOL_BUTTONS: Array<{
  id: ArenaTool;
  label: string;
  title: string;
  icon: typeof MousePointer2;
}> = [
  {
    id: 'select',
    label: 'Move',
    title: 'Select, drag, or resize obstacles (and drag Start Pose) — works live while running!',
    icon: MousePointer2,
  },
  {
    id: 'paint_black',
    label: 'Tape',
    title: 'Paint matte-black line-following tape on the floor',
    icon: Paintbrush,
  },
  {
    id: 'paint_white',
    label: 'Erase',
    title: 'Erase black floor tape back to white',
    icon: Eraser,
  },
  {
    id: 'add_rect',
    label: '+ Block',
    title: 'Click on the arena to place a rectangular wall/block',
    icon: SquarePlus,
  },
  {
    id: 'add_circle',
    label: '+ Pillar',
    title: 'Click on the arena to place a circular pillar obstacle',
    icon: CirclePlus,
  },
  {
    id: 'move_start',
    label: 'Start',
    title: 'Click & drag to set robot starting spot and aim its heading',
    icon: Navigation,
  },
];

/**
 * Interactive 2D Top-Down Robot Driving Arena & Environment Builder.
 * Renders the pixel-exact WorldScene floor raster, 10 cm grid, obstacles,
 * trajectory trail, ±15° HC-SR04 ultrasonic cone, and authentic Maqueen Lite 4.2 robot.
 * Supports live mid-run floor painting and obstacle dragging/resizing via WorldMutationBus.
 */
export function ArenaViewport() {
  const snapshot = useSimulatorStore((s) => s.snapshot);
  const arenaId = useSimulatorStore((s) => s.arenaId);
  const arenaScene = useSimulatorStore((s) => s.arenaScene);
  const savedArenas = useSimulatorStore((s) => s.savedArenas);
  const arenaUndoCount = useSimulatorStore((s) => s.arenaUndoStack.length);
  const arenaTool = useSimulatorStore((s) => s.arenaTool);
  const brushWidthMm = useSimulatorStore((s) => s.brushWidthMm);
  const selectedObstacleIndex = useSimulatorStore((s) => s.selectedObstacleIndex);
  const physicsMode = useSimulatorStore((s) => s.physicsMode);
  const sensorSourceMode = useSimulatorStore((s) => s.sensorSourceMode);
  const showTrail = useSimulatorStore((s) => s.showTrail);
  const hardwareConfig = useSimulatorStore((s) => s.hardwareConfig);
  const uiTheme = useSimulatorStore((s) => s.uiTheme);

  const setArenaId = useSimulatorStore((s) => s.setArenaId);
  const setPhysicsMode = useSimulatorStore((s) => s.setPhysicsMode);
  const setSensorSourceMode = useSimulatorStore((s) => s.setSensorSourceMode);
  const toggleShowTrail = useSimulatorStore((s) => s.toggleShowTrail);
  const resetRobotPose = useSimulatorStore((s) => s.resetRobotPose);

  const setArenaTool = useSimulatorStore((s) => s.setArenaTool);
  const setBrushWidthMm = useSimulatorStore((s) => s.setBrushWidthMm);
  const setSelectedObstacleIndex = useSimulatorStore((s) => s.setSelectedObstacleIndex);
  const pushArenaUndoSnapshot = useSimulatorStore((s) => s.pushArenaUndoSnapshot);
  const paintFloorSegment = useSimulatorStore((s) => s.paintFloorSegment);
  const addArenaObstacle = useSimulatorStore((s) => s.addArenaObstacle);
  const updateArenaObstacle = useSimulatorStore((s) => s.updateArenaObstacle);
  const deleteArenaObstacle = useSimulatorStore((s) => s.deleteArenaObstacle);
  const setArenaStartPose = useSimulatorStore((s) => s.setArenaStartPose);
  const clearArenaFloor = useSimulatorStore((s) => s.clearArenaFloor);
  const resetCurrentArena = useSimulatorStore((s) => s.resetCurrentArena);
  const undoArenaEdit = useSimulatorStore((s) => s.undoArenaEdit);
  const saveCustomArena = useSimulatorStore((s) => s.saveCustomArena);
  const deleteSavedArena = useSimulatorStore((s) => s.deleteSavedArena);
  const importArenaScene = useSimulatorStore((s) => s.importArenaScene);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const transformRef = useRef<CanvasTransform>({ offsetX: 0, offsetY: 0, scale: 1 });
  const dragRef = useRef<DragSession | null>(null);

  const [hoverWorld, setHoverWorld] = useState<{ x: number; y: number } | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [savingCourse, setSavingCourse] = useState(false);
  const [courseNameDraft, setCourseNameDraft] = useState('');
  const [courseToast, setCourseToast] = useState<string | null>(null);

  const arena: ArenaSnapshot = useMemo(() => {
    if (snapshot?.arena) return snapshot.arena;
    return {
      sceneId: arenaScene.id,
      sceneName: arenaScene.name,
      widthMm: arenaScene.widthMm,
      heightMm: arenaScene.heightMm,
      mmPerPixel: arenaScene.mmPerPixel,
      floorRevision: 0,
      physicsMode,
      sensorSourceMode,
      robot: {
        x: arenaScene.startPose.x,
        y: arenaScene.startPose.y,
        thetaRad: arenaScene.startPose.thetaRad,
        compassHeading: thetaRadToCompassDegrees(arenaScene.startPose.thetaRad),
        vLeftMmPerSec: 0,
        vRightMmPerSec: 0,
        linearSpeedMmPerSec: 0,
        angularSpeedRadPerSec: 0,
        wheelLeftRad: 0,
        wheelRightRad: 0,
        collided: false,
        hitObstacleId: null,
        collisionCount: 0,
        distanceTraveledMm: 0,
        trail: [{ x: arenaScene.startPose.x, y: arenaScene.startPose.y }],
      },
      lineSensors: {
        left: 1,
        right: 1,
        leftPos: { x: arenaScene.startPose.x + 30, y: arenaScene.startPose.y - 8 },
        rightPos: { x: arenaScene.startPose.x + 30, y: arenaScene.startPose.y + 8 },
        leftReflectance: 255,
        rightReflectance: 255,
      },
      ultrasonicCone: {
        origin: { x: arenaScene.startPose.x + 42, y: arenaScene.startPose.y },
        distanceCm: null,
        hitPoint: null,
        rays: [],
      },
      obstacles: arenaScene.obstacles,
      floorStrokes: arenaScene.floorStrokes,
      startPose: arenaScene.startPose,
    };
  }, [snapshot?.arena, arenaScene, physicsMode, sensorSourceMode]);

  const floorStrokeKey = useMemo(
    () =>
      `${arena.sceneId}:${arena.widthMm}x${arena.heightMm}:${arena.mmPerPixel}:${arena.floorRevision}`,
    [arena.sceneId, arena.widthMm, arena.heightMm, arena.mmPerPixel, arena.floorRevision]
  );

  const offscreenFloorRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const getOffscreenFloor = () => {
    if (!offscreenFloorRef.current || offscreenFloorRef.current.key !== floorStrokeKey) {
      offscreenFloorRef.current = {
        key: floorStrokeKey,
        canvas: buildOffscreenFloorCanvas(
          arena.widthMm,
          arena.heightMm,
          arena.mmPerPixel,
          arena.floorStrokes
        ),
      };
    }
    return offscreenFloorRef.current.canvas;
  };

  // Delete selected obstacle with Delete / Backspace when canvas area has focus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedObstacleIndex === null) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.target as HTMLElement | null)?.closest('.cm-editor')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteArenaObstacle(selectedObstacleIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedObstacleIndex, deleteArenaObstacle]);

  const clientToWorld = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const { offsetX, offsetY, scale } = transformRef.current;
    if (scale <= 0) return null;
    const wx = (clientX - rect.left - offsetX) / scale;
    const wy = (clientY - rect.top - offsetY) / scale;
    return {
      x: Math.max(0, Math.min(arena.widthMm, wx)),
      y: Math.max(0, Math.min(arena.heightMm, wy)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (arenaTool === 'paint_black' || arenaTool === 'paint_white') {
      pushArenaUndoSnapshot();
      const color: 0 | 255 = arenaTool === 'paint_black' ? 0 : 255;
      paintFloorSegment(pt.x, pt.y, pt.x + 0.5, pt.y + 0.5, brushWidthMm, color);
      dragRef.current = { kind: 'paint', lastX: pt.x, lastY: pt.y, color, widthMm: brushWidthMm };
      return;
    }

    if (arenaTool === 'add_rect') {
      const idx = addArenaObstacle('rect', pt.x, pt.y, 90, 90);
      setArenaTool('select');
      const created = useSimulatorStore.getState().arenaScene.obstacles[idx];
      if (created && created.kind === 'rect') {
        dragRef.current = {
          kind: 'move_obs',
          index: idx,
          offsetX: pt.x - created.x,
          offsetY: pt.y - created.y,
          undoPushed: true,
        };
      }
      return;
    }

    if (arenaTool === 'add_circle') {
      const idx = addArenaObstacle('circle', pt.x, pt.y, 45);
      setArenaTool('select');
      dragRef.current = { kind: 'move_obs', index: idx, offsetX: 0, offsetY: 0, undoPushed: true };
      return;
    }

    if (arenaTool === 'move_start') {
      pushArenaUndoSnapshot();
      const clampedX = Math.max(45, Math.min(arena.widthMm - 45, pt.x));
      const clampedY = Math.max(45, Math.min(arena.heightMm - 45, pt.y));
      setArenaStartPose(clampedX, clampedY, arena.startPose.thetaRad);
      dragRef.current = { kind: 'move_start', anchorX: clampedX, anchorY: clampedY, undoPushed: true };
      return;
    }

    // Tool === 'select': 1. Check resize handle of currently selected obstacle
    if (selectedObstacleIndex !== null && arena.obstacles[selectedObstacleIndex]) {
      const selObs = arena.obstacles[selectedObstacleIndex];
      const handle = getResizeHandlePos(selObs);
      if (Math.hypot(pt.x - handle.x, pt.y - handle.y) <= 22) {
        dragRef.current = { kind: 'resize_obs', index: selectedObstacleIndex, undoPushed: false };
        return;
      }
    }

    // 2. Check obstacle hit
    const hitIdx = hitTestObstacle(arena.obstacles, pt.x, pt.y);
    if (hitIdx !== null) {
      setSelectedObstacleIndex(hitIdx);
      const obs = arena.obstacles[hitIdx];
      dragRef.current = {
        kind: 'move_obs',
        index: hitIdx,
        offsetX: pt.x - obs.x,
        offsetY: pt.y - obs.y,
        undoPushed: false,
      };
      return;
    }

    // 3. Check Start Pose marker hit in Select mode
    if (Math.hypot(pt.x - arena.startPose.x, pt.y - arena.startPose.y) <= 28) {
      setSelectedObstacleIndex(null);
      dragRef.current = {
        kind: 'move_start',
        anchorX: arena.startPose.x,
        anchorY: arena.startPose.y,
        undoPushed: false,
      };
      return;
    }

    setSelectedObstacleIndex(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = clientToWorld(e.clientX, e.clientY);
    setHoverWorld(pt);
    const drag = dragRef.current;
    if (!drag || !pt) return;

    if (drag.kind === 'paint') {
      if (Math.hypot(pt.x - drag.lastX, pt.y - drag.lastY) >= 7) {
        paintFloorSegment(drag.lastX, drag.lastY, pt.x, pt.y, drag.widthMm, drag.color);
        drag.lastX = pt.x;
        drag.lastY = pt.y;
      }
      return;
    }

    if (drag.kind === 'move_obs') {
      const obs = useSimulatorStore.getState().arenaScene.obstacles[drag.index];
      if (!obs) return;
      if (!drag.undoPushed) {
        pushArenaUndoSnapshot();
        drag.undoPushed = true;
      }
      if (obs.kind === 'rect') {
        const nx = Math.max(0, Math.min(arena.widthMm - obs.width, pt.x - drag.offsetX));
        const ny = Math.max(0, Math.min(arena.heightMm - obs.height, pt.y - drag.offsetY));
        updateArenaObstacle(drag.index, nx, ny, obs.width, obs.height);
      } else {
        const nx = Math.max(obs.radius, Math.min(arena.widthMm - obs.radius, pt.x - drag.offsetX));
        const ny = Math.max(obs.radius, Math.min(arena.heightMm - obs.radius, pt.y - drag.offsetY));
        updateArenaObstacle(drag.index, nx, ny, obs.radius, 0);
      }
      return;
    }

    if (drag.kind === 'resize_obs') {
      const obs = useSimulatorStore.getState().arenaScene.obstacles[drag.index];
      if (!obs) return;
      if (!drag.undoPushed) {
        pushArenaUndoSnapshot();
        drag.undoPushed = true;
      }
      if (obs.kind === 'rect') {
        const nw = Math.max(24, Math.min(arena.widthMm - obs.x, pt.x - obs.x));
        const nh = Math.max(24, Math.min(arena.heightMm - obs.y, pt.y - obs.y));
        updateArenaObstacle(drag.index, obs.x, obs.y, nw, nh);
      } else {
        const nr = Math.max(18, Math.min(200, Math.hypot(pt.x - obs.x, pt.y - obs.y)));
        updateArenaObstacle(drag.index, obs.x, obs.y, nr, 0);
      }
      return;
    }

    if (drag.kind === 'move_start') {
      if (arenaTool === 'move_start') {
        // Click sets position; dragging aims the heading direction!
        const dx = pt.x - drag.anchorX;
        const dy = pt.y - drag.anchorY;
        if (Math.hypot(dx, dy) >= 12) {
          const angle = Math.atan2(dy, dx);
          setArenaStartPose(drag.anchorX, drag.anchorY, angle);
        }
      } else {
        // In Select mode, dragging the Start marker moves its position
        if (!drag.undoPushed) {
          pushArenaUndoSnapshot();
          drag.undoPushed = true;
        }
        setArenaStartPose(pt.x, pt.y, arena.startPose.thetaRad);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  // Paint canvas whenever snapshot, container size, hover preview, or selection changes
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const render = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelW = Math.floor(rect.width * dpr);
      const pixelH = Math.floor(rect.height * dpr);
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const isLight = uiTheme === 'light';
      ctx.fillStyle = isLight ? '#ebe7dd' : '#020617';
      ctx.fillRect(0, 0, rect.width, rect.height);

      const pad = 14;
      const availW = Math.max(40, rect.width - pad * 2);
      const availH = Math.max(40, rect.height - pad * 2);
      const scale = Math.min(availW / arena.widthMm, availH / arena.heightMm);
      const drawW = arena.widthMm * scale;
      const drawH = arena.heightMm * scale;
      const offsetX = (rect.width - drawW) / 2;
      const offsetY = (rect.height - drawH) / 2;
      transformRef.current = { offsetX, offsetY, scale };

      if (isLight) {
        ctx.save();
        ctx.shadowColor = 'rgba(20, 28, 39, 0.14)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(offsetX, offsetY, drawW, drawH);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // 1. WYSIWYG Floor Raster
      const floorCanvas = getOffscreenFloor();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(floorCanvas, 0, 0, arena.widthMm, arena.heightMm);
      ctx.imageSmoothingEnabled = true;

      // 2. 10 cm (100 mm) reference grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.2;
      for (let gx = 100; gx < arena.widthMm; gx += 100) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, arena.heightMm);
        ctx.stroke();
      }
      for (let gy = 100; gy < arena.heightMm; gy += 100) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(arena.widthMm, gy);
        ctx.stroke();
      }

      // Outer arena boundary wall
      ctx.strokeStyle = arena.robot.hitObstacleId?.startsWith('wall-')
        ? '#f43f5e'
        : '#334155';
      ctx.lineWidth = 5;
      ctx.strokeRect(0, 0, arena.widthMm, arena.heightMm);

      // 3. Start Pose Marker (clickable/draggable)
      ctx.save();
      ctx.translate(arena.startPose.x, arena.startPose.y);
      ctx.rotate(arena.startPose.thetaRad);
      ctx.strokeStyle =
        arenaTool === 'move_start' ? '#10b981' : 'rgba(16, 185, 129, 0.65)';
      ctx.lineWidth = arenaTool === 'move_start' ? 3.5 : 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(6, -8);
      ctx.lineTo(28, 0);
      ctx.lineTo(6, 8);
      ctx.stroke();
      ctx.restore();

      // 4. Trajectory Trail
      if (showTrail && arena.robot.trail.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.65)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(arena.robot.trail[0].x, arena.robot.trail[0].y);
        for (let i = 1; i < arena.robot.trail.length; i++) {
          ctx.lineTo(arena.robot.trail[i].x, arena.robot.trail[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 5. Obstacles + Interactive Selection / Resize Handles
      arena.obstacles.forEach((obs, idx) => {
        const isHit = arena.robot.collided && arena.robot.hitObstacleId === obs.id;
        const isSelected = idx === selectedObstacleIndex;
        ctx.save();
        ctx.fillStyle = obs.color ?? '#334155';
        ctx.strokeStyle = isHit ? '#f43f5e' : isSelected ? '#38bdf8' : '#0f172a';
        ctx.lineWidth = isHit || isSelected ? 4.5 : 2.5;

        if (obs.kind === 'rect') {
          ctx.beginPath();
          ctx.roundRect(obs.x, obs.y, obs.width, obs.height, 8);
          ctx.fill();
          ctx.stroke();
          if (obs.label && obs.width >= 36 && obs.height >= 26) {
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '700 17px ui-sans-serif, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(obs.label, obs.x + obs.width / 2, obs.y + obs.height / 2, obs.width - 8);
          }
        } else {
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (obs.label && obs.radius >= 24) {
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '700 17px ui-sans-serif, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(obs.label, obs.x, obs.y, obs.radius * 1.7);
          }
        }

        // Resize handle for selected obstacle
        if (isSelected) {
          const handle = getResizeHandlePos(obs);
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(handle.x - 9, handle.y - 9, 18, 18, 4);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      });

      // 6. HC-SR04 Ultrasonic ±15° Cone
      if (
        hardwareConfig.ultrasonicAttached &&
        sensorSourceMode === 'live_arena' &&
        arena.ultrasonicCone.rays.length >= 2
      ) {
        const { origin, rays, hitPoint, distanceCm } = arena.ultrasonicCone;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        for (const r of rays) {
          ctx.lineTo(r.endX, r.endY);
        }
        ctx.closePath();
        ctx.fillStyle =
          distanceCm !== null && distanceCm < 20
            ? 'rgba(245, 158, 11, 0.18)'
            : 'rgba(56, 189, 248, 0.14)';
        ctx.fill();

        ctx.strokeStyle =
          distanceCm !== null && distanceCm < 20
            ? 'rgba(245, 158, 11, 0.4)'
            : 'rgba(56, 189, 248, 0.32)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < rays.length; i += 2) {
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.lineTo(rays[i].endX, rays[i].endY);
          ctx.stroke();
        }

        if (hitPoint && distanceCm !== null) {
          ctx.beginPath();
          ctx.arc(hitPoint.x, hitPoint.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = distanceCm < 20 ? '#f59e0b' : '#0284c7';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();

          const label = `${distanceCm.toFixed(1)} cm`;
          ctx.font = '700 20px ui-monospace, SFMono-Regular, monospace';
          const textW = ctx.measureText(label).width;
          const bx = Math.max(8, Math.min(arena.widthMm - textW - 24, hitPoint.x + 12));
          const by = Math.max(30, Math.min(arena.heightMm - 14, hitPoint.y - 26));
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          ctx.roundRect(bx - 6, by - 18, textW + 14, 26, 6);
          ctx.fill();
          ctx.fillStyle = distanceCm < 20 ? '#fbbf24' : '#38bdf8';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx + 1, by - 4);
        }
        ctx.restore();
      }

      // 7. Maqueen Lite 4.2 Top-Down Robot
      drawRobot(ctx, arena, snapshot?.maqueen);

      // 8. Live Brush / Placement Preview Cursor
      if (hoverWorld) {
        if (arenaTool === 'paint_black' || arenaTool === 'paint_white') {
          ctx.save();
          ctx.beginPath();
          ctx.arc(hoverWorld.x, hoverWorld.y, brushWidthMm / 2, 0, Math.PI * 2);
          ctx.strokeStyle = arenaTool === 'paint_black' ? '#0f172a' : '#0284c7';
          ctx.fillStyle =
            arenaTool === 'paint_black'
              ? 'rgba(15, 23, 42, 0.25)'
              : 'rgba(248, 250, 252, 0.6)';
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (arenaTool === 'add_rect') {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.roundRect(hoverWorld.x - 45, hoverWorld.y - 45, 90, 90, 8);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (arenaTool === 'add_circle') {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(hoverWorld.x, hoverWorld.y, 45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // 9. Scale indicator
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(arena.widthMm - 154, arena.heightMm - 34, 144, 24, 5);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 15px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1 grid = 10 cm', arena.widthMm - 82, arena.heightMm - 22);

      ctx.restore();
      ctx.restore();
    };

    let rafId = 0;
    const scheduleRender = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(render);
    };

    render();
    const ro = new ResizeObserver(scheduleRender);
    ro.observe(container);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    arena,
    snapshot?.maqueen,
    showTrail,
    hardwareConfig.ultrasonicAttached,
    sensorSourceMode,
    floorStrokeKey,
    selectedObstacleIndex,
    arenaTool,
    brushWidthMm,
    hoverWorld,
    uiTheme,
  ]);

  const showToast = (msg: string) => {
    setCourseToast(msg);
    setTimeout(() => setCourseToast(null), 2000);
  };

  const handleSaveCustomCourse = async () => {
    await saveCustomArena(courseNameDraft || `Custom Course ${savedArenas.length + 1}`);
    setSavingCourse(false);
    setCourseNameDraft('');
    showToast('Course saved!');
  };

  const handleExportCourseJson = () => {
    const blob = new Blob([JSON.stringify(arenaScene, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${arenaScene.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.arena.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported JSON');
  };

  const handleImportCourseJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const sanitized = sanitizeSceneDefinition(parsed);
      if (sanitized) {
        importArenaScene(sanitized);
        showToast('Imported course!');
      } else {
        showToast('Invalid arena JSON');
      }
    } catch {
      showToast('Invalid JSON file');
    }
    e.target.value = '';
  };

  const activeDistCm =
    sensorSourceMode === 'live_arena'
      ? hardwareConfig.ultrasonicAttached
        ? arena.ultrasonicCone.distanceCm
        : null
      : snapshot?.maqueen.ultrasonicDistanceCm ?? null;

  const isCustomSavedActive = savedArenas.some((a) => a.id === arenaId);

  const canvasCursorClass =
    arenaTool === 'paint_black' || arenaTool === 'paint_white'
      ? 'cursor-crosshair'
      : arenaTool === 'add_rect' || arenaTool === 'add_circle' || arenaTool === 'move_start'
      ? 'cursor-copy'
      : 'cursor-default';

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-950">
      {/* Row 1: Calm Single-Line Arena Header (Course, Physics, Reset Pose & Edit Arena toggle) */}
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-800 bg-slate-900 px-2 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-1">
          <div className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <Tooltip label="Switch among 6 ready-made courses or your saved custom tracks">
              <select
                value={arenaId}
                onChange={(e) => setArenaId(e.target.value)}
                aria-label="Select 2D Arena course"
                className="max-w-[146px] rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] font-medium text-slate-200 outline-none focus:border-sky-500"
              >
                <optgroup label="Built-in Courses (6)">
                  {ARENA_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
                {savedArenas.length > 0 && (
                  <optgroup label="Saved Custom Courses">
                    {savedArenas.map((a) => (
                      <option key={a.id} value={a.id}>
                        ★ {a.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </Tooltip>
            {isCustomSavedActive && (
              <Tooltip label="Delete this saved custom course">
                <button
                  type="button"
                  onClick={() => void deleteSavedArena(arenaId)}
                  className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:border-rose-500/50 hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </Tooltip>
            )}
          </div>

          {/* 1-Click Ideal vs Realistic Maqueen Physics Toggle */}
          <Tooltip label="Ideal: crisp zero-drift physics. Realistic: motor deadzone (PWM 32), 65 ms lag, 4.2V & L/R drift.">
            <div className="flex items-center rounded-md border border-slate-700 bg-slate-950 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPhysicsMode('ideal')}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-semibold transition ${
                  physicsMode === 'ideal'
                    ? 'btn-on-solid bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                Ideal
              </button>
              <button
                type="button"
                onClick={() => setPhysicsMode('realistic')}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-semibold transition ${
                  physicsMode === 'realistic'
                    ? 'btn-on-solid bg-amber-500 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Wrench className="h-3 w-3" />
                Realistic
              </button>
            </div>
          </Tooltip>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip label="Show or hide the robot's driving path trail">
            <button
              type="button"
              onClick={toggleShowTrail}
              className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition ${
                showTrail
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Route className="h-3 w-3" />
              Trail
            </button>
          </Tooltip>

          <Tooltip label="Snap the robot back to its green starting marker (works live mid-run)">
            <button
              type="button"
              onClick={resetRobotPose}
              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Start
            </button>
          </Tooltip>

          <Tooltip
            label={
              showBuilder
                ? 'Hide Arena Builder tools for a cleaner view'
                : 'Open Arena Builder to paint black tape, drag/drop obstacles, or switch sensor mode'
            }
          >
            <button
              type="button"
              onClick={() => {
                setShowBuilder((open) => {
                  const next = !open;
                  if (!next) setArenaTool('select');
                  return next;
                });
              }}
              aria-expanded={showBuilder}
              className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition ${
                showBuilder
                  ? 'btn-on-solid border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Paintbrush className="h-3 w-3" />
              Edit Arena
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Row 2 (Expandable on demand): Interactive Environment Builder & Sensor Source Strip */}
      {showBuilder && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-dashed border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            {TOOL_BUTTONS.map(({ id, label, title, icon: Icon }) => (
              <Tooltip key={id} label={title}>
                <button
                  type="button"
                  onClick={() => setArenaTool(id)}
                  className={`flex items-center gap-1 rounded px-2 py-1 font-medium transition ${
                    arenaTool === id
                      ? 'btn-on-solid bg-sky-600 text-white'
                      : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              </Tooltip>
            ))}

            {(arenaTool === 'paint_black' || arenaTool === 'paint_white') && (
              <select
                value={brushWidthMm}
                onChange={(e) => setBrushWidthMm(Number(e.target.value))}
                aria-label="Tape brush width"
                title="Line width in mm"
                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono text-[10px] text-sky-300 outline-none"
              >
                <option value={16}>16 mm</option>
                <option value={22}>22 mm</option>
                <option value={34}>34 mm</option>
                <option value={48}>48 mm</option>
              </select>
            )}

            {selectedObstacleIndex !== null && (
              <Tooltip label="Delete selected obstacle (Delete key)">
                <button
                  type="button"
                  onClick={() => deleteArenaObstacle(selectedObstacleIndex)}
                  className="flex items-center gap-1 rounded bg-rose-600/15 px-2 py-1 font-medium text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-600/25"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </Tooltip>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {/* Live Arena vs Manual Bench Sensor Source Toggle */}
            <Tooltip label="Live Arena: sensors sample the 2D floor & obstacles. Manual Bench: use right-panel sliders.">
              <div className="flex items-center rounded-md border border-slate-700 bg-slate-900 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setSensorSourceMode('live_arena')}
                  className={`rounded px-1.5 py-0.5 font-medium transition ${
                    sensorSourceMode === 'live_arena'
                      ? 'btn-on-solid bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Live Sensors
                </button>
                <button
                  type="button"
                  onClick={() => setSensorSourceMode('manual_bench')}
                  className={`rounded px-1.5 py-0.5 font-medium transition ${
                    sensorSourceMode === 'manual_bench'
                      ? 'btn-on-solid bg-violet-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Manual Bench
                </button>
              </div>
            </Tooltip>

            <Tooltip label="Undo last arena edit">
              <button
                type="button"
                onClick={undoArenaEdit}
                disabled={arenaUndoCount === 0}
                className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
              >
                <Undo2 className="h-3 w-3" />
              </button>
            </Tooltip>

            <Tooltip label="Erase all painted black tape from the floor">
              <button
                type="button"
                onClick={clearArenaFloor}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:bg-slate-800"
              >
                Clear Tape
              </button>
            </Tooltip>

            <Tooltip label="Restore this course to its default obstacles and floor">
              <button
                type="button"
                onClick={resetCurrentArena}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:bg-slate-800"
              >
                Reset Course
              </button>
            </Tooltip>

            {savingCourse ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  autoFocus
                  value={courseNameDraft}
                  onChange={(e) => setCourseNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveCustomCourse();
                    if (e.key === 'Escape') setSavingCourse(false);
                  }}
                  placeholder="Course name..."
                  className="w-36 rounded border border-sky-500/60 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-100 outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveCustomCourse()}
                  className="btn-on-solid rounded bg-emerald-600 px-2 py-0.5 font-semibold text-white hover:opacity-90"
                >
                  Save
                </button>
              </div>
            ) : (
              <Tooltip label="Save this custom track/arena locally in your browser">
                <button
                  type="button"
                  onClick={() => {
                    setCourseNameDraft(arenaScene.name.replace(/^\d+\.\s*/, ''));
                    setSavingCourse(true);
                  }}
                  className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
                >
                  <Save className="h-3 w-3 text-emerald-400" />
                  Save
                </button>
              </Tooltip>
            )}

            <input
              ref={importInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportCourseJson}
            />
            <Tooltip label="Import a custom course (.arena.json)">
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:bg-slate-800"
              >
                <Upload className="h-3 w-3" />
              </button>
            </Tooltip>
            <Tooltip label="Download current course as .arena.json">
              <button
                type="button"
                onClick={handleExportCourseJson}
                className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:bg-slate-800"
              >
                <Download className="h-3 w-3" />
              </button>
            </Tooltip>

            {courseToast && (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                {courseToast}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Interactive Canvas Stage */}
      <div ref={containerRef} className="relative min-h-[260px] flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => setHoverWorld(null)}
          className={`block h-full w-full touch-none ${canvasCursorClass}`}
        />

        {/* Subtle Physics Mode Legend Badge */}
        {physicsMode === 'realistic' && (
          <div className="pointer-events-none absolute left-3 top-2.5 rounded-md border border-amber-500/40 bg-slate-950/85 px-2 py-1 text-[10px] font-medium text-amber-300 backdrop-blur-sm">
            Realistic Maqueen · PWM deadzone 32 · 65 ms lag · 4.2V · L/R drift
          </div>
        )}
      </div>

      {/* Bottom Live Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-800 bg-slate-900/90 px-3 py-1.5 font-mono text-[11px] text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Pos:{' '}
            <strong className="text-sky-300">
              ({(arena.robot.x / 10).toFixed(1)}, {(arena.robot.y / 10).toFixed(1)}) cm
            </strong>
          </span>
          <span className="flex items-center gap-1">
            <Compass className="h-3 w-3 text-emerald-400" />
            <strong className="text-emerald-300">{arena.robot.compassHeading}°</strong>
          </span>
          <span className="flex items-center gap-1">
            <Gauge className="h-3 w-3 text-sky-400" />
            <strong className="text-slate-100">
              {(arena.robot.linearSpeedMmPerSec / 10).toFixed(1)} cm/s
            </strong>
          </span>
          <span>
            Dist:{' '}
            <strong className="text-slate-200">
              {(arena.robot.distanceTraveledMm / 10).toFixed(1)} cm
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span>
            Line:{' '}
            <strong className={arena.lineSensors.left === 0 ? 'text-amber-300' : 'text-slate-300'}>
              L={arena.lineSensors.left}
            </strong>{' '}
            <strong className={arena.lineSensors.right === 0 ? 'text-amber-300' : 'text-slate-300'}>
              R={arena.lineSensors.right}
            </strong>
          </span>
          <span className="flex items-center gap-1">
            <Radio className="h-3 w-3 text-sky-400" />
            <strong className="text-sky-300">
              {!hardwareConfig.ultrasonicAttached
                ? 'Detached'
                : activeDistCm === null
                ? 'No Echo'
                : `${activeDistCm.toFixed(1)} cm`}
            </strong>
          </span>
          <span
            className={
              arena.robot.collisionCount > 0 ? 'font-bold text-rose-400' : 'text-slate-400'
            }
          >
            Hits: {arena.robot.collisionCount}
          </span>
        </div>
      </div>
    </div>
  );
}
