/**
 * Headless 2D World Scene representation (100% browser-DOM-free).
 *
 * Units: millimeters (mm). Origin (0, 0) = top-left; +x = East (right), +y = South (down).
 * Heading thetaRad: 0 = East (+x), +pi/2 = South (+y), pi = West (-x), -pi/2 = North (-y).
 *
 * Floor reflectance is rasterized into a compact grayscale Uint8Array (255=white, 0=black)
 * used BOTH by the IR line sensors AND by the 2D Canvas renderer for guaranteed WYSIWYG.
 */

export interface RectObstacle {
  id: string;
  kind: 'rect';
  x: number;      // top-left x (mm)
  y: number;      // top-left y (mm)
  width: number;  // mm
  height: number; // mm
  color?: string;
  label?: string;
}

export interface CircleObstacle {
  id: string;
  kind: 'circle';
  x: number;      // center x (mm)
  y: number;      // center y (mm)
  radius: number; // mm
  color?: string;
  label?: string;
}

export type WorldObstacle = RectObstacle | CircleObstacle;

export interface FloorStroke {
  kind: 'polyline' | 'roundedRect' | 'circle';
  color: 0 | 255;       // 0 = black tape, 255 = white erase
  widthMm: number;
  points?: Array<{ x: number; y: number }>;
  closed?: boolean;
  // For roundedRect
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  cornerRadius?: number;
  // For circle
  cx?: number;
  cy?: number;
  radius?: number;
}

export interface RobotStartPose {
  x: number;        // mm
  y: number;        // mm
  thetaRad: number; // radians (0 = East, -pi/2 = North)
}

export interface WorldSceneDefinition {
  id: string;
  name: string;
  description: string;
  widthMm: number;
  heightMm: number;
  /** Millimeters per floor raster pixel (default 2 mm -> 600x400 grid for 1200x800 arena). */
  mmPerPixel: number;
  startPose: RobotStartPose;
  obstacles: WorldObstacle[];
  floorStrokes: FloorStroke[];
}

let globalFloorRevisionSeq = 1;

export class WorldScene {
  public readonly id: string;
  public readonly name: string;
  public readonly description: string;
  public readonly widthMm: number;
  public readonly heightMm: number;
  public readonly mmPerPixel: number;
  public readonly gridWidth: number;
  public readonly gridHeight: number;
  public readonly floorGrid: Uint8Array;
  public startPose: RobotStartPose;
  public obstacles: WorldObstacle[];
  public floorStrokes: FloorStroke[];
  /** Globally monotonic revision incremented on every raster build or capsule edit (guarantees Canvas cache invalidation even across Undo/Reset). */
  public floorRevision = 0;

  constructor(def: WorldSceneDefinition) {
    this.id = def.id;
    this.name = def.name;
    this.description = def.description ?? '';
    this.widthMm = def.widthMm;
    this.heightMm = def.heightMm;
    this.mmPerPixel = def.mmPerPixel;
    this.gridWidth = Math.ceil(def.widthMm / def.mmPerPixel);
    this.gridHeight = Math.ceil(def.heightMm / def.mmPerPixel);
    this.floorGrid = new Uint8Array(this.gridWidth * this.gridHeight);
    this.startPose = { ...def.startPose };
    this.obstacles = def.obstacles.map((o) => ({ ...o }));
    this.floorStrokes = def.floorStrokes.map((s) => ({
      ...s,
      points: s.points ? s.points.map((p) => ({ ...p })) : undefined,
    }));

    this.rebuildFloorRaster();
  }

  public rebuildFloorRaster(): void {
    // Default white surface (255)
    this.floorGrid.fill(255);
    for (const stroke of this.floorStrokes) {
      this.rasterizeStroke(stroke);
    }
    this.floorRevision = ++globalFloorRevisionSeq;
  }

  /**
   * Sample floor reflectance (0..255) at world coordinates (xMm, yMm).
   * Out-of-bounds returns 255 (white).
   */
  public sampleReflectance(xMm: number, yMm: number): number {
    const gx = Math.floor(xMm / this.mmPerPixel);
    const gy = Math.floor(yMm / this.mmPerPixel);
    if (gx < 0 || gx >= this.gridWidth || gy < 0 || gy >= this.gridHeight) {
      return 255;
    }
    return this.floorGrid[gy * this.gridWidth + gx];
  }

  public rasterizeStroke(stroke: FloorStroke): void {
    const radiusMm = Math.max(1, stroke.widthMm / 2);

    if (stroke.kind === 'polyline' && stroke.points && stroke.points.length >= 2) {
      const pts = stroke.points;
      const count = stroke.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < count; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        this.drawCapsule(a.x, a.y, b.x, b.y, radiusMm, stroke.color);
      }
      return;
    }

    if (
      stroke.kind === 'circle' &&
      stroke.cx !== undefined &&
      stroke.cy !== undefined &&
      stroke.radius !== undefined
    ) {
      const segments = 96;
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < segments; i++) {
        const ang = (i / segments) * Math.PI * 2;
        pts.push({
          x: stroke.cx + Math.cos(ang) * stroke.radius,
          y: stroke.cy + Math.sin(ang) * stroke.radius,
        });
      }
      for (let i = 0; i < segments; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % segments];
        this.drawCapsule(a.x, a.y, b.x, b.y, radiusMm, stroke.color);
      }
      return;
    }

    if (
      stroke.kind === 'roundedRect' &&
      stroke.x !== undefined &&
      stroke.y !== undefined &&
      stroke.width !== undefined &&
      stroke.height !== undefined
    ) {
      const x = stroke.x;
      const y = stroke.y;
      const w = stroke.width;
      const h = stroke.height;
      const r = Math.min(stroke.cornerRadius ?? 80, w / 2, h / 2);
      const pts: Array<{ x: number; y: number }> = [];

      const addArc = (cx: number, cy: number, startAng: number, endAng: number, steps = 20) => {
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const a = startAng + (endAng - startAng) * t;
          pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
        }
      };

      // Top-right, bottom-right, bottom-left, top-left arcs
      addArc(x + w - r, y + r, -Math.PI / 2, 0);
      addArc(x + w - r, y + h - r, 0, Math.PI / 2);
      addArc(x + r, y + h - r, Math.PI / 2, Math.PI);
      addArc(x + r, y + r, Math.PI, Math.PI * 1.5);

      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        this.drawCapsule(a.x, a.y, b.x, b.y, radiusMm, stroke.color);
      }
    }
  }

  /**
   * Paint a smooth capsule segment from (x1, y1) to (x2, y2) with radiusMm into floorGrid.
   */
  public drawCapsule(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radiusMm: number,
    value: 0 | 255
  ): void {
    const minX = Math.max(0, Math.floor((Math.min(x1, x2) - radiusMm) / this.mmPerPixel));
    const maxX = Math.min(
      this.gridWidth - 1,
      Math.ceil((Math.max(x1, x2) + radiusMm) / this.mmPerPixel)
    );
    const minY = Math.max(0, Math.floor((Math.min(y1, y2) - radiusMm) / this.mmPerPixel));
    const maxY = Math.min(
      this.gridHeight - 1,
      Math.ceil((Math.max(y1, y2) + radiusMm) / this.mmPerPixel)
    );

    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    const rSq = radiusMm * radiusMm;

    for (let gy = minY; gy <= maxY; gy++) {
      const py = (gy + 0.5) * this.mmPerPixel;
      const rowOffset = gy * this.gridWidth;
      for (let gx = minX; gx <= maxX; gx++) {
        const px = (gx + 0.5) * this.mmPerPixel;
        let t = 0;
        if (lenSq > 1e-6) {
          t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
        }
        const cx = x1 + t * dx;
        const cy = y1 + t * dy;
        const distSq = (px - cx) * (px - cx) + (py - cy) * (py - cy);
        if (distSq <= rSq) {
          this.floorGrid[rowOffset + gx] = value;
        }
      }
    }
    this.floorRevision = ++globalFloorRevisionSeq;
  }

  /**
   * Append a live freehand painted segment directly to floorGrid and floorStrokes.
   * Merges contiguous segments of identical color & width into the trailing polyline
   * so snapshot serialization stays lightweight even after long freehand painting.
   */
  public appendFreehandSegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    widthMm: number,
    color: 0 | 255
  ): void {
    const r = Math.max(1, widthMm / 2);
    this.drawCapsule(x1, y1, x2, y2, r, color);

    const last = this.floorStrokes[this.floorStrokes.length - 1];
    if (
      last &&
      last.kind === 'polyline' &&
      !last.closed &&
      last.color === color &&
      Math.abs(last.widthMm - widthMm) < 0.5 &&
      last.points &&
      last.points.length > 0
    ) {
      const tail = last.points[last.points.length - 1];
      if (Math.hypot(tail.x - x1, tail.y - y1) <= 2.0) {
        last.points.push({ x: Math.round(x2 * 10) / 10, y: Math.round(y2 * 10) / 10 });
        return;
      }
    }

    this.floorStrokes.push({
      kind: 'polyline',
      color,
      widthMm,
      points: [
        { x: Math.round(x1 * 10) / 10, y: Math.round(y1 * 10) / 10 },
        { x: Math.round(x2 * 10) / 10, y: Math.round(y2 * 10) / 10 },
      ],
    });
  }

  public clearFloor(): void {
    this.floorStrokes = [];
    this.rebuildFloorRaster();
  }

  public addObstacle(obs: WorldObstacle): void {
    this.obstacles.push({ ...obs });
  }

  public updateObstacleAt(
    index: number,
    x: number,
    y: number,
    widthOrRadius: number,
    height: number
  ): void {
    const obs = this.obstacles[index];
    if (!obs) return;
    if (obs.kind === 'rect') {
      obs.x = Math.max(0, Math.min(this.widthMm - 20, x));
      obs.y = Math.max(0, Math.min(this.heightMm - 20, y));
      obs.width = Math.max(20, Math.min(this.widthMm - obs.x, widthOrRadius));
      obs.height = Math.max(20, Math.min(this.heightMm - obs.y, height));
    } else {
      const r = Math.max(15, Math.min(250, widthOrRadius));
      obs.radius = r;
      obs.x = Math.max(r, Math.min(this.widthMm - r, x));
      obs.y = Math.max(r, Math.min(this.heightMm - r, y));
    }
  }

  public deleteObstacleAt(index: number): void {
    if (index >= 0 && index < this.obstacles.length) {
      this.obstacles.splice(index, 1);
    }
  }

  public setStartPose(x: number, y: number, thetaRad: number): void {
    this.startPose = {
      x: Math.max(45, Math.min(this.widthMm - 45, x)),
      y: Math.max(45, Math.min(this.heightMm - 45, y)),
      thetaRad,
    };
  }

  public toDefinition(): WorldSceneDefinition {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      widthMm: this.widthMm,
      heightMm: this.heightMm,
      mmPerPixel: this.mmPerPixel,
      startPose: { ...this.startPose },
      obstacles: this.obstacles.map((o) => ({ ...o })),
      floorStrokes: this.floorStrokes.map((s) => ({
        ...s,
        points: s.points ? s.points.map((p) => ({ ...p })) : undefined,
      })),
    };
  }
}
