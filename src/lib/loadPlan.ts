import { type ContainerSpec, ROAD_PAYLOAD_LIMIT_KG } from "@/lib/containers";
import {
  type CargoDimensionsCm,
  type FloorPlacement,
  type StowageResult,
  clampDimensions,
} from "@/lib/stowage";

/** Referencia CTU Code: no concentrar más del 60 % de la masa en media longitud. */
export const HALF_LENGTH_SHARE_LIMIT_PCT = 60;

export type LoadPlan = {
  /** Dimensiones interiores del contenedor (cm). */
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  cartonHeightCm: number;
  floor: FloorPlacement[];
  boxCount: number;
  levels: number;
  used: { lengthCm: number; widthCm: number; heightCm: number };
  free: { lengthCm: number; widthCm: number; heightCm: number };
  weight: {
    cargoKg: number;
    grossKg: number;
    frontPct: number;
    rearPct: number;
    leftPct: number;
    rightPct: number;
    /** Centro de gravedad desde la pared frontal (cm). */
    centerXCm: number;
    unbalanced: boolean;
  };
  limit: "space" | "payload" | "road" | "none";
};

/** Cajas presentes en un nivel (0 = piso) para el primer contenedor. */
export function boxesOnLevel(plan: LoadPlan, level: number): number {
  return Math.max(0, Math.min(plan.floor.length, plan.boxCount - level * plan.floor.length));
}

export function buildLoadPlan(
  container: ContainerSpec,
  dimensions: CargoDimensionsCm,
  grossWeightKg: number,
  stowage: StowageResult,
): LoadPlan {
  const lengthCm = container.internal.lengthM * 100;
  const widthCm = container.internal.widthM * 100;
  const heightCm = container.internal.heightM * 100;
  const cartonHeightCm = clampDimensions(dimensions).heightCm;
  const floor = stowage.floorPlacements;
  const boxCount = floor.length > 0 ? stowage.loadedBoxesFirstContainer : 0;
  const levels = boxCount > 0 ? Math.ceil(boxCount / floor.length) : 0;

  let usedLength = 0;
  let usedWidth = 0;
  let momentX = 0;
  let front = 0;
  let left = 0;

  // Cada posición en planta lleva tantas cajas como niveles completos, más el parcial.
  const fullLevels = floor.length > 0 ? Math.floor(boxCount / floor.length) : 0;
  const remainder = boxCount - fullLevels * floor.length;
  floor.forEach((box, index) => {
    const stacked = fullLevels + (index < remainder ? 1 : 0);
    if (stacked === 0) return;
    usedLength = Math.max(usedLength, box.xCm + box.lengthCm);
    usedWidth = Math.max(usedWidth, box.yCm + box.widthCm);
    momentX += stacked * (box.xCm + box.lengthCm / 2);
    // Fracción de la caja que cae en la mitad frontal / izquierda.
    front += stacked * Math.min(1, Math.max(0, (lengthCm / 2 - box.xCm) / box.lengthCm));
    left += stacked * Math.min(1, Math.max(0, (widthCm / 2 - box.yCm) / box.widthCm));
  });

  const usedHeight = levels * cartonHeightCm;
  const frontPct = boxCount > 0 ? (front / boxCount) * 100 : 0;
  const leftPct = boxCount > 0 ? (left / boxCount) * 100 : 0;
  const cargoKg = boxCount * grossWeightKg;

  let limit: LoadPlan["limit"] = "none";
  if (stowage.containersRequired > 1) {
    const max = stowage.maxBoxesPerContainer;
    limit =
      max === stowage.maxBoxesBySpace
        ? "space"
        : container.payloadKg < ROAD_PAYLOAD_LIMIT_KG
          ? "payload"
          : "road";
  }

  return {
    lengthCm,
    widthCm,
    heightCm,
    cartonHeightCm,
    floor,
    boxCount,
    levels,
    used: { lengthCm: usedLength, widthCm: usedWidth, heightCm: usedHeight },
    free: {
      lengthCm: Math.max(0, lengthCm - usedLength),
      widthCm: Math.max(0, widthCm - usedWidth),
      heightCm: Math.max(0, heightCm - usedHeight),
    },
    weight: {
      cargoKg,
      grossKg: cargoKg + container.tareKg,
      frontPct,
      rearPct: boxCount > 0 ? 100 - frontPct : 0,
      leftPct,
      rightPct: boxCount > 0 ? 100 - leftPct : 0,
      centerXCm: boxCount > 0 ? momentX / boxCount : 0,
      unbalanced:
        boxCount > 0 &&
        Math.max(frontPct, 100 - frontPct) > HALF_LENGTH_SHARE_LIMIT_PCT + 0.05,
    },
    limit,
  };
}
