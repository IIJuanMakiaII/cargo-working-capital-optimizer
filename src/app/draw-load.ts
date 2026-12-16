import { boxesOnLevel, type LoadPlan } from "@/lib/loadPlan";
import type { FloorPlacement } from "@/lib/stowage";

export type ViewMode = "iso" | "top" | "side";

/** Color por nivel: rampa fría; ámbar, violeta y rosa quedan reservados. */
export const LEVEL_COLORS = ["#0e7490", "#2b5c9e", "#0f766e", "#4a5fb8"] as const;

export const DEFAULT_YAW = Math.PI / 4;
const PITCH = Math.atan(1 / Math.SQRT2); // isométrico verdadero
export const MAX_DETAILED_BOXES = 6000;
const MAX_SORTED_FLOOR = 1500;
const EDGE = "#67e8f9";
const FRAME = "#52647d";
const DIM = "#94a3b8";
const FREE = "#fbbf24";
const FONT = '12px "SFMono-Regular", Consolas, "Liberation Mono", monospace';

type Point = [number, number];

const metres = (cm: number) =>
  `${(cm / 100).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;

function shade(hex: string, factor: number) {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) =>
    Math.min(255, Math.round(((value >> shift) & 255) * factor));
  return `rgb(${channel(16)} ${channel(8)} ${channel(0)})`;
}

function polygon(ctx: CanvasRenderingContext2D, points: Point[], fill?: string, stroke?: string) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function line(ctx: CanvasRenderingContext2D, a: Point, b: Point, color: string, dash: number[] = []) {
  ctx.save();
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.stroke();
  ctx.restore();
}

/** Etiqueta con fondo, acotada al lienzo para que nunca se corte. */
function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) {
  const { width, height } = ctx.canvas.getBoundingClientRect();
  const w = ctx.measureText(text).width + 8;
  const left = Math.min(Math.max(2, x - w / 2), width - w - 2);
  const top = Math.min(Math.max(2, y - 9), height - 20);
  ctx.fillStyle = "rgb(9 13 22 / 88%)";
  ctx.fillRect(left, top, w, 18);
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + 4, top + 9.5);
}

/** Cota: línea con topes y medida centrada. */
function dimension(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  text: string,
  color = DIM,
) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / length) * 4;
  const ny = ((b[0] - a[0]) / length) * 4;
  line(ctx, a, b, color);
  line(ctx, [a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny], color);
  line(ctx, [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], color);
  label(ctx, text, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, color);
}

/**
 * Orden de pintado para cajas alineadas a ejes que no se solapan: A va antes que B
 * si un plano las separa y A queda del lado lejano. El orden vale para todos los niveles.
 */
function paintOrder(floor: FloorPlacement[], dirX: number, dirY: number): number[] {
  const depth = (b: FloorPlacement) =>
    (b.xCm + b.lengthCm / 2) * dirX + (b.yCm + b.widthCm / 2) * dirY;
  const byDepth = floor.map((_, i) => i).sort((a, b) => depth(floor[a]) - depth(floor[b]));
  if (floor.length > MAX_SORTED_FLOOR) return byDepth;

  const behind = (a: FloorPlacement, b: FloorPlacement) => {
    const e = 1e-6;
    if (a.xCm + a.lengthCm <= b.xCm + e) return dirX > 0;
    if (b.xCm + b.lengthCm <= a.xCm + e) return dirX < 0;
    if (a.yCm + a.widthCm <= b.yCm + e) return dirY > 0;
    return dirY < 0;
  };
  const visited = new Uint8Array(floor.length);
  const order: number[] = [];
  const visit = (i: number) => {
    if (visited[i]) return;
    visited[i] = 1;
    for (const j of byDepth) if (!visited[j] && behind(floor[j], floor[i])) visit(j);
    order.push(i);
  };
  byDepth.forEach(visit);
  return order;
}

function drawIso(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  plan: LoadPlan,
  shownLevels: number,
  yaw: number,
) {
  const { lengthCm: L, widthCm: W, heightCm: H, cartonHeightCm: h } = plan;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const sp = Math.sin(PITCH);
  const cp = Math.cos(PITCH);
  // Proyección ortográfica: x = largo, y = ancho, z = alto.
  const raw = (x: number, y: number, z: number): Point => [
    (x - L / 2) * cos - (y - W / 2) * sin,
    ((x - L / 2) * sin + (y - W / 2) * cos) * sp - z * cp,
  ];
  const corners = [0, L].flatMap((x) => [0, W].flatMap((y) => [0, H].map((z) => raw(x, y, z))));
  const xs = corners.map((p) => p[0]);
  const ys = corners.map((p) => p[1]);
  const pad = width < 520 ? 34 : 52;
  const scale = Math.min(
    (width - pad * 2) / (Math.max(...xs) - Math.min(...xs)),
    (height - pad * 2) / (Math.max(...ys) - Math.min(...ys)),
  );
  const ox = width / 2 - ((Math.max(...xs) + Math.min(...xs)) / 2) * scale;
  const oy = height / 2 - ((Math.max(...ys) + Math.min(...ys)) / 2) * scale;
  const p = (x: number, y: number, z: number): Point => {
    const [u, v] = raw(x, y, z);
    return [ox + u * scale, oy + v * scale];
  };

  // Caras del contenedor visibles desde la cámara: las cercanas quedan abiertas.
  const nearX = sin >= 0 ? L : 0;
  const nearY = cos >= 0 ? W : 0;
  const farX = L - nearX;
  const farY = W - nearY;
  ctx.lineWidth = 1;
  polygon(ctx, [p(0, 0, 0), p(L, 0, 0), p(L, W, 0), p(0, W, 0)], "#0c1a2b", FRAME);
  polygon(ctx, [p(farX, 0, 0), p(farX, W, 0), p(farX, W, H), p(farX, 0, H)], "rgb(30 58 84 / 28%)", FRAME);
  polygon(ctx, [p(0, farY, 0), p(L, farY, 0), p(L, farY, H), p(0, farY, H)], "rgb(30 58 84 / 18%)", FRAME);

  const faces = (x0: number, y0: number, z0: number, x1: number, y1: number, color: string) => {
    const z1 = z0 + h;
    const fx = sin >= 0 ? x1 : x0;
    const fy = cos >= 0 ? y1 : y0;
    polygon(ctx, [p(fx, y0, z0), p(fx, y1, z0), p(fx, y1, z1), p(fx, y0, z1)], shade(color, 0.72), EDGE);
    polygon(ctx, [p(x0, fy, z0), p(x1, fy, z0), p(x1, fy, z1), p(x0, fy, z1)], shade(color, 0.92), EDGE);
    polygon(ctx, [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], shade(color, 1.22), EDGE);
  };

  ctx.lineWidth = 0.6;
  const aggregated = plan.boxCount > MAX_DETAILED_BOXES;
  const order = aggregated ? [] : paintOrder(plan.floor, sin, cos);
  for (let level = 0; level < shownLevels; level += 1) {
    const count = boxesOnLevel(plan, level);
    const color = LEVEL_COLORS[level % LEVEL_COLORS.length];
    if (aggregated) {
      const slice = plan.floor.slice(0, count);
      faces(
        0,
        0,
        level * h,
        Math.max(...slice.map((b) => b.xCm + b.lengthCm)),
        Math.max(...slice.map((b) => b.yCm + b.widthCm)),
        color,
      );
      continue;
    }
    for (const i of order) {
      if (i >= count) continue;
      const box = plan.floor[i];
      faces(box.xCm, box.yCm, level * h, box.xCm + box.lengthCm, box.yCm + box.widthCm, color);
    }
  }

  // Aristas frontales del contenedor, semitransparentes sobre la carga.
  ctx.lineWidth = 1;
  polygon(ctx, [p(nearX, 0, 0), p(nearX, W, 0), p(nearX, W, H), p(nearX, 0, H)], "rgb(34 211 238 / 4%)", "rgb(148 163 184 / 60%)");
  polygon(ctx, [p(0, nearY, 0), p(L, nearY, 0), p(L, nearY, H), p(0, nearY, H)], "rgb(34 211 238 / 4%)", "rgb(148 163 184 / 60%)");
  polygon(ctx, [p(0, 0, H), p(L, 0, H), p(L, W, H), p(0, W, H)], undefined, "rgb(148 163 184 / 60%)");

  // Cotas exteriores, desplazadas hacia afuera de las caras cercanas.
  const gap = 18 / scale;
  const outX = nearX + (nearX === L ? gap : -gap);
  const outY = nearY + (nearY === W ? gap : -gap);
  dimension(ctx, p(0, outY, 0), p(L, outY, 0), `L ${metres(L)}`);
  dimension(ctx, p(outX, 0, 0), p(outX, W, 0), `A ${metres(W)}`);
  // La arista vertical más a la izquierda no compite con las otras dos cotas.
  const uprights: [number, number][] = [[0, 0], [0, W], [L, 0], [L, W]];
  const [ux, uy] = uprights.reduce((a, b) => (p(b[0], b[1], 0)[0] < p(a[0], a[1], 0)[0] ? b : a));
  const top = p(ux, uy, H);
  const base = p(ux, uy, 0);
  dimension(ctx, [base[0] - 14, base[1]], [top[0] - 14, top[1]], `H ${metres(H)}`);
}

function drawFlat(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  plan: LoadPlan,
  shownLevels: number,
  mode: "top" | "side",
) {
  const { lengthCm: L, cartonHeightCm: h } = plan;
  const V = mode === "top" ? plan.widthCm : plan.heightCm;
  const margin = { left: 30, right: 30, top: 34, bottom: 46 };
  const scale = Math.min(
    (width - margin.left - margin.right) / L,
    (height - margin.top - margin.bottom) / V,
  );
  const x0 = (width - L * scale) / 2;
  const y0 = margin.top + (height - margin.top - margin.bottom - V * scale) / 2;
  const x = (cm: number) => x0 + cm * scale;
  // En alzado el piso queda abajo.
  const y = (cm: number) => (mode === "top" ? y0 + cm * scale : y0 + (V - cm) * scale);
  const rect = (bx: number, by: number, bw: number, bh: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 0.6;
    ctx.strokeRect(bx, by, bw, bh);
  };

  ctx.fillStyle = "#0c1a2b";
  ctx.fillRect(x0, y0, L * scale, V * scale);

  // Huella de las cajas visibles hasta el nivel elegido.
  let usedL = 0;
  let usedV = 0;
  for (let level = 0; level < shownLevels; level += 1) {
    const count = boxesOnLevel(plan, level);
    const color = LEVEL_COLORS[level % LEVEL_COLORS.length];
    const boxes = plan.floor.slice(0, count);
    // En alzado se pintan primero las filas del fondo.
    if (mode === "side") boxes.sort((a, b) => a.yCm - b.yCm);
    for (const box of boxes) {
      usedL = Math.max(usedL, box.xCm + box.lengthCm);
      if (mode === "top") {
        usedV = Math.max(usedV, box.yCm + box.widthCm);
        const fill = level === shownLevels - 1 ? color : shade(color, 0.45);
        rect(x(box.xCm), y(box.yCm), box.lengthCm * scale, box.widthCm * scale, fill);
      } else {
        usedV = Math.max(usedV, (level + 1) * h);
        rect(x(box.xCm), y((level + 1) * h), box.lengthCm * scale, h * scale, color);
      }
    }
  }

  ctx.strokeStyle = FRAME;
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, L * scale, V * scale);

  const bottom = y0 + V * scale;
  dimension(ctx, [x0, bottom + 30], [x(L), bottom + 30], `Largo ${metres(L)}`);
  dimension(ctx, [x0 - 16, y0], [x0 - 16, bottom], metres(V));
  if (usedL > 0) {
    dimension(ctx, [x0, bottom + 12], [x(usedL), bottom + 12], `Carga ${metres(usedL)}`, EDGE);
    if (L - usedL > 0.5) {
      dimension(ctx, [x(usedL), y0 - 14], [x(L), y0 - 14], `Libre ${metres(L - usedL)}`, FREE);
    }
    if (V - usedV > 0.5) {
      const from = mode === "top" ? y(usedV) : y0;
      const to = mode === "top" ? bottom : y(usedV);
      dimension(ctx, [x(L) + 14, from], [x(L) + 14, to], metres(V - usedV), FREE);
    }
  }
  // Centro de gravedad de la carga completa frente al centro geométrico.
  if (plan.boxCount > 0) {
    line(ctx, [x(L / 2), y0], [x(L / 2), bottom], DIM, [2, 4]);
    const cg = x(plan.weight.centerXCm);
    const color = plan.weight.unbalanced ? "#fb7185" : "#34d399";
    line(ctx, [cg, y0], [cg, bottom], color, [6, 3]);
    label(ctx, "CG", cg, y0 + 10, color);
  }
}

export function drawLoad(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  plan: LoadPlan,
  options: { mode: ViewMode; shownLevels: number; yaw: number },
) {
  ctx.clearRect(0, 0, width, height);
  ctx.font = FONT;
  ctx.lineJoin = "round";
  if (options.mode === "iso") drawIso(ctx, width, height, plan, options.shownLevels, options.yaw);
  else drawFlat(ctx, width, height, plan, options.shownLevels, options.mode);
}
