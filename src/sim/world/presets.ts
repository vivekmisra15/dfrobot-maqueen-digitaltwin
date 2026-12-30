import type { WorldSceneDefinition } from './WorldScene';

/**
 * Six ready-made 1.2 m × 0.8 m educational robotics courses covering every
 * core Maqueen Lite experiment (open practice, straight & curved line following,
 * obstacle avoidance, corridor maze, and multi-object slalom navigation).
 */
export const ARENA_PRESETS: WorldSceneDefinition[] = [
  {
    id: 'open-practice',
    name: '1. Open Practice Area',
    description:
      'Clean 1.2 m × 0.8 m white tabletop mat with a 10 cm grid — ideal for motor tests, curves, and square patterns.',
    widthMm: 1200,
    heightMm: 800,
    mmPerPixel: 2,
    startPose: { x: 260, y: 400, thetaRad: 0 },
    obstacles: [],
    floorStrokes: [],
  },
  {
    id: 'straight-line-track',
    name: '2. Straight Line-Following Track',
    description:
      'Long 94 cm matte-black electrical-tape straight line with start & finish crossbars for testing P13/P14 sensors and basic straight tracking.',
    widthMm: 1200,
    heightMm: 800,
    mmPerPixel: 2,
    startPose: { x: 180, y: 400, thetaRad: 0 },
    obstacles: [],
    floorStrokes: [
      {
        kind: 'polyline',
        color: 0,
        widthMm: 22,
        points: [
          { x: 130, y: 400 },
          { x: 1070, y: 400 },
        ],
      },
      // Finish T-bar at x=1070 so students can detect end-of-line or stop accurately
      {
        kind: 'polyline',
        color: 0,
        widthMm: 22,
        points: [
          { x: 1070, y: 330 },
          { x: 1070, y: 470 },
        ],
      },
    ],
  },
  {
    id: 'curved-line-track',
    name: '3. Curved Line-Following Track',
    description:
      'Standard 22 mm matte-black electrical-tape oval loop on white floor. Robot starts aligned on the top straight.',
    widthMm: 1200,
    heightMm: 800,
    mmPerPixel: 2,
    startPose: { x: 460, y: 180, thetaRad: 0 },
    obstacles: [],
    floorStrokes: [
      {
        kind: 'roundedRect',
        color: 0,
        widthMm: 22,
        x: 200,
        y: 180,
        width: 800,
        height: 440,
        cornerRadius: 200,
      },
    ],
  },
  {
    id: 'obstacle-course',
    name: '4. Obstacle Avoidance Course',
    description:
      'Arena with rectangular blocks and circular pillars for testing HC-SR04 ultrasonic detection and autonomous avoidance.',
    widthMm: 1200,
    heightMm: 800,
    mmPerPixel: 2,
    startPose: { x: 180, y: 400, thetaRad: 0 },
    obstacles: [
      {
        id: 'obs-front-box',
        kind: 'rect',
        x: 470,
        y: 320,
        width: 90,
        height: 160,
        color: '#334155',
        label: 'Block A',
      },
      {
        id: 'obs-top-pillar',
        kind: 'circle',
        x: 760,
        y: 220,
        radius: 58,
        color: '#475569',
        label: 'Pillar 1',
      },
      {
        id: 'obs-bottom-pillar',
        kind: 'circle',
        x: 780,
        y: 580,
        radius: 62,
        color: '#475569',
        label: 'Pillar 2',
      },
      {
        id: 'obs-far-wall',
        kind: 'rect',
        x: 960,
        y: 310,
        width: 70,
        height: 180,
        color: '#334155',
        label: 'Wall B',
      },
    ],
    floorStrokes: [],
  },
  {
    id: 'maze',
    name: '5. Corridor Maze',
    description:
      'S-shaped walled corridor maze (≥21 cm passages) with a matte-black circular goal pad in the bottom-right corner.',
    widthMm: 1200,
    heightMm: 800,
    mmPerPixel: 2,
    startPose: { x: 130, y: 140, thetaRad: 0 },
    obstacles: [
      {
        id: 'maze-wall-1',
        kind: 'rect',
        x: 0,
        y: 265,
        width: 890,
        height: 28,
        color: '#1e293b',
        label: 'Wall 1',
      },
      {
        id: 'maze-wall-2',
        kind: 'rect',
        x: 310,
        y: 505,
        width: 890,
        height: 28,
        color: '#1e293b',
        label: 'Wall 2',
      },
      {
        id: 'maze-baffle',
        kind: 'rect',
        x: 580,
        y: 533,
        width: 30,
        height: 75,
        color: '#334155',
        label: '',
      },
    ],
    floorStrokes: [
      // Goal ring in bottom-right corridor so line sensors can detect arrival!
      {
        kind: 'circle',
        color: 0,
        widthMm: 22,
        cx: 1050,
        cy: 670,
        radius: 42,
      },
    ],
  },
  {
    id: 'multi-object-nav',
    name: '6. Multi-Object Navigation Course',
    description:
      'Mixed-size boxes, narrow posts, circular pillars, and a floor guide path for advanced combined sensor navigation missions.',
    widthMm: 1200,
    heightMm: 800,
    mmPerPixel: 2,
    startPose: { x: 140, y: 400, thetaRad: 0 },
    obstacles: [
      {
        id: 'nav-gate-n',
        kind: 'rect',
        x: 340,
        y: 120,
        width: 50,
        height: 180,
        color: '#334155',
        label: 'Gate N',
      },
      {
        id: 'nav-gate-s',
        kind: 'rect',
        x: 340,
        y: 500,
        width: 50,
        height: 180,
        color: '#334155',
        label: 'Gate S',
      },
      {
        id: 'nav-small-post',
        kind: 'circle',
        x: 560,
        y: 400,
        radius: 34,
        color: '#64748b',
        label: 'Post',
      },
      {
        id: 'nav-box-top',
        kind: 'rect',
        x: 730,
        y: 150,
        width: 120,
        height: 85,
        color: '#334155',
        label: 'Crate 1',
      },
      {
        id: 'nav-pillar-bot',
        kind: 'circle',
        x: 790,
        y: 560,
        radius: 68,
        color: '#475569',
        label: 'Tank',
      },
      {
        id: 'nav-end-block',
        kind: 'rect',
        x: 1010,
        y: 330,
        width: 75,
        height: 140,
        color: '#334155',
        label: 'Dock',
      },
    ],
    floorStrokes: [
      {
        kind: 'polyline',
        color: 0,
        widthMm: 20,
        points: [
          { x: 140, y: 400 },
          { x: 430, y: 400 },
          { x: 560, y: 270 },
          { x: 720, y: 360 },
          { x: 920, y: 400 },
        ],
      },
    ],
  },
];

/** Backwards-compatible alias for earlier imports. */
export const PHASE3_ARENA_PRESETS = ARENA_PRESETS;

export function getArenaPresetById(id: string): WorldSceneDefinition {
  const found = ARENA_PRESETS.find((p) => p.id === id) ?? ARENA_PRESETS[0];
  return cloneSceneDefinition(found);
}

export function cloneSceneDefinition(def: WorldSceneDefinition): WorldSceneDefinition {
  return {
    ...def,
    startPose: { ...def.startPose },
    obstacles: def.obstacles.map((o) => ({ ...o })),
    floorStrokes: def.floorStrokes.map((s) => ({
      ...s,
      points: s.points ? s.points.map((p) => ({ ...p })) : undefined,
    })),
  };
}

function finiteOr(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/**
 * Strictly validate and sanitize untrusted WorldSceneDefinition objects
 * (from imported .arena.json files or IndexedDB persistence) so malformed data
 * can never inject NaN poses, zero dimensions, or invalid obstacles into physics.
 */
export function sanitizeSceneDefinition(raw: unknown): WorldSceneDefinition | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.obstacles) || !Array.isArray(obj.floorStrokes)) return null;

  const widthMm = Math.max(400, Math.min(4000, finiteOr(obj.widthMm, 1200)));
  const heightMm = Math.max(400, Math.min(4000, finiteOr(obj.heightMm, 800)));
  const mmPerPixel = Math.max(1, Math.min(10, finiteOr(obj.mmPerPixel, 2)));

  const rawPose = (obj.startPose && typeof obj.startPose === 'object'
    ? obj.startPose
    : {}) as Record<string, unknown>;
  const startPose = {
    x: Math.max(45, Math.min(widthMm - 45, finiteOr(rawPose.x, 260))),
    y: Math.max(45, Math.min(heightMm - 45, finiteOr(rawPose.y, 400))),
    thetaRad: finiteOr(rawPose.thetaRad, 0),
  };

  const obstacles: WorldSceneDefinition['obstacles'] = [];
  for (let i = 0; i < obj.obstacles.length; i++) {
    const o = obj.obstacles[i] as Record<string, unknown> | null;
    if (!o || typeof o !== 'object') continue;
    const id = typeof o.id === 'string' && o.id.trim() ? o.id : `obs-${i + 1}`;
    const color = typeof o.color === 'string' ? o.color : undefined;
    const label = typeof o.label === 'string' ? o.label : undefined;

    if (o.kind === 'rect') {
      const w = Math.max(20, Math.min(widthMm, finiteOr(o.width, 80)));
      const h = Math.max(20, Math.min(heightMm, finiteOr(o.height, 80)));
      const x = Math.max(0, Math.min(widthMm - w, finiteOr(o.x, 100)));
      const y = Math.max(0, Math.min(heightMm - h, finiteOr(o.y, 100)));
      obstacles.push({ id, kind: 'rect', x, y, width: w, height: h, color, label });
    } else if (o.kind === 'circle') {
      const r = Math.max(15, Math.min(250, finiteOr(o.radius, 45)));
      const x = Math.max(r, Math.min(widthMm - r, finiteOr(o.x, 200)));
      const y = Math.max(r, Math.min(heightMm - r, finiteOr(o.y, 200)));
      obstacles.push({ id, kind: 'circle', x, y, radius: r, color, label });
    }
  }

  const floorStrokes: WorldSceneDefinition['floorStrokes'] = [];
  for (const sRaw of obj.floorStrokes) {
    const s = sRaw as Record<string, unknown> | null;
    if (!s || typeof s !== 'object') continue;
    const color: 0 | 255 = s.color === 255 ? 255 : 0;
    const widthMmStroke = Math.max(4, Math.min(120, finiteOr(s.widthMm, 22)));
    if (s.kind === 'polyline' && Array.isArray(s.points)) {
      const pts = s.points
        .filter((p): p is { x: number; y: number } => {
          const pt = p as Record<string, unknown> | null;
          return !!pt && typeof pt.x === 'number' && Number.isFinite(pt.x) && typeof pt.y === 'number' && Number.isFinite(pt.y);
        })
        .map((p) => ({ x: p.x, y: p.y }));
      if (pts.length >= 2) {
        floorStrokes.push({
          kind: 'polyline',
          color,
          widthMm: widthMmStroke,
          points: pts,
          closed: Boolean(s.closed),
        });
      }
    } else if (s.kind === 'circle') {
      floorStrokes.push({
        kind: 'circle',
        color,
        widthMm: widthMmStroke,
        cx: finiteOr(s.cx, widthMm / 2),
        cy: finiteOr(s.cy, heightMm / 2),
        radius: Math.max(10, finiteOr(s.radius, 100)),
      });
    } else if (s.kind === 'roundedRect') {
      floorStrokes.push({
        kind: 'roundedRect',
        color,
        widthMm: widthMmStroke,
        x: finiteOr(s.x, 100),
        y: finiteOr(s.y, 100),
        width: Math.max(40, finiteOr(s.width, 400)),
        height: Math.max(40, finiteOr(s.height, 300)),
        cornerRadius: Math.max(0, finiteOr(s.cornerRadius, 60)),
      });
    }
  }

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : `imported_${Date.now()}`,
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name : 'Imported Course',
    description: typeof obj.description === 'string' ? obj.description : '',
    widthMm,
    heightMm,
    mmPerPixel,
    startPose,
    obstacles,
    floorStrokes,
  };
}
