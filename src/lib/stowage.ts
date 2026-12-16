import {
  type ContainerSpec,
  ROAD_PAYLOAD_LIMIT_KG,
} from "@/lib/containers";

export type CargoDimensionsCm = {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
};

export type StowageInput = {
  dimensions: CargoDimensionsCm;
  grossWeightKg: number;
  quantity: number;
  stackable: boolean;
  maxStackHeightCm: number;
  container: ContainerSpec;
};

const EPSILON = 1e-6;

export type FloorPlacement = {
  xCm: number;
  yCm: number;
  lengthCm: number;
  widthCm: number;
};

export type StowageResult = {
  totalVolumeM3: number;
  totalWeightKg: number;
  totalWeightTonnes: number;
  stowageFactorM3PerTonne: number;
  boxesByFloor: number;
  stackLevels: number;
  fitPossible: boolean;
  maxBoxesBySpace: number;
  maxBoxesByPayload: number;
  maxBoxesByRoad: number;
  maxBoxesPerContainer: number;
  containersBySpaceAndPayload: number;
  containersRequired: number;
  loadedBoxesFirstContainer: number;
  volumeUtilizationPct: number;
  payloadUtilizationPct: number;
  firstContainerWeightKg: number;
  diagnosis: "volume" | "weight" | "road";
  /**
   * Límite vial por unidad (carga + tara frente a 24,5 t):
   * ok = el llenado físico cumple; capped = obliga a cargar menos cajas por unidad;
   * exceeded = una sola caja más la tara ya lo supera.
   */
  roadStatus: "ok" | "capped" | "exceeded";
  /** Peso bruto (carga + tara) de la unidad más pesada del plan, en kg. */
  unitGrossKg: number;
  /** Peso bruto que tendría la unidad si solo limitaran espacio y payload. */
  unrestrictedUnitGrossKg: number;
  floorPlacements: FloorPlacement[];
};

/** Menor dimensión de caja que se estiba (cm); evita patrones de millones de piezas. */
export const MIN_CARTON_CM = 5;

/**
 * Mezcla dos bloques de orientación (L×A y A×L) repartiendo el eje "across".
 * El eje "along" se llena con tantas columnas como quepan en cada bloque.
 */
function splitPattern(
  alongCm: number,
  acrossCm: number,
  cartonA: number,
  cartonB: number,
) {
  let best = { count: 0, rowsA: 0, rowsB: 0 };
  for (let rowsA = 0; rowsA * cartonB <= acrossCm + EPSILON; rowsA += 1) {
    const rowsB = Math.floor((acrossCm - rowsA * cartonB + EPSILON) / cartonA);
    const count =
      rowsA * Math.floor((alongCm + EPSILON) / cartonA) +
      rowsB * Math.floor((alongCm + EPSILON) / cartonB);
    if (count > best.count) best = { count, rowsA, rowsB };
  }
  return best;
}

function findFloorPlacements(
  containerLengthCm: number,
  containerWidthCm: number,
  cartonLengthCm: number,
  cartonWidthCm: number,
): FloorPlacement[] {
  // Bloques separados a lo ancho (filas) o a lo largo (secciones): se usa el mayor.
  const byWidth = splitPattern(containerLengthCm, containerWidthCm, cartonLengthCm, cartonWidthCm);
  const byLength = splitPattern(containerWidthCm, containerLengthCm, cartonWidthCm, cartonLengthCm);
  const placements: FloorPlacement[] = [];

  if (byWidth.count >= byLength.count) {
    let yCm = 0;
    const block = (rows: number, lengthCm: number, widthCm: number) => {
      const columns = Math.floor((containerLengthCm + EPSILON) / lengthCm);
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          placements.push({ xCm: column * lengthCm, yCm, lengthCm, widthCm });
        }
        yCm += widthCm;
      }
    };
    block(byWidth.rowsA, cartonLengthCm, cartonWidthCm);
    block(byWidth.rowsB, cartonWidthCm, cartonLengthCm);
  } else {
    let xCm = 0;
    const block = (sections: number, lengthCm: number, widthCm: number) => {
      const across = Math.floor((containerWidthCm + EPSILON) / widthCm);
      for (let section = 0; section < sections; section += 1) {
        for (let index = 0; index < across; index += 1) {
          placements.push({ xCm, yCm: index * widthCm, lengthCm, widthCm });
        }
        xCm += lengthCm;
      }
    };
    block(byLength.rowsA, cartonLengthCm, cartonWidthCm);
    block(byLength.rowsB, cartonWidthCm, cartonLengthCm);
  }

  // Orden de cargue: desde la pared frontal hacia la puerta.
  return placements.sort((a, b) => a.xCm - b.xCm || a.yCm - b.yCm);
}

export function clampDimensions(dimensions: CargoDimensionsCm): CargoDimensionsCm {
  return {
    lengthCm: Math.max(MIN_CARTON_CM, dimensions.lengthCm),
    widthCm: Math.max(MIN_CARTON_CM, dimensions.widthCm),
    heightCm: Math.max(MIN_CARTON_CM, dimensions.heightCm),
  };
}

export function calculateStowage(input: StowageInput): StowageResult {
  const { container, quantity, grossWeightKg } = input;
  const dimensions = clampDimensions(input.dimensions);
  const safeQuantity = Math.max(0, Math.floor(quantity));
  const cartonVolumeM3 =
    (dimensions.lengthCm * dimensions.widthCm * dimensions.heightCm) / 1_000_000;
  const totalVolumeM3 = cartonVolumeM3 * safeQuantity;
  const totalWeightKg = grossWeightKg * safeQuantity;
  const totalWeightTonnes = totalWeightKg / 1_000;
  const containerLengthCm = container.internal.lengthM * 100;
  const containerWidthCm = container.internal.widthM * 100;
  const containerHeightCm = container.internal.heightM * 100;
  const floorPlacements = findFloorPlacements(
    containerLengthCm,
    containerWidthCm,
    dimensions.lengthCm,
    dimensions.widthCm,
  );
  const boxesByFloor = floorPlacements.length;
  const stackHeightCm = Math.min(
    containerHeightCm,
    Math.max(dimensions.heightCm, input.maxStackHeightCm),
  );
  const stackLevels = input.stackable
    ? Math.max(1, Math.floor((stackHeightCm + EPSILON) / dimensions.heightCm))
    : 1;
  const fitPossible = boxesByFloor > 0 && dimensions.heightCm <= containerHeightCm;
  const maxBoxesBySpace = fitPossible ? boxesByFloor * stackLevels : 0;
  const maxBoxesByPayload =
    grossWeightKg > 0 ? Math.floor(container.payloadKg / grossWeightKg) : maxBoxesBySpace;
  const maxBoxesByRoad =
    grossWeightKg > 0
      ? Math.max(0, Math.floor((ROAD_PAYLOAD_LIMIT_KG - container.tareKg) / grossWeightKg))
      : maxBoxesBySpace;
  const maxBoxesPerContainer =
    fitPossible && maxBoxesByPayload > 0 && maxBoxesByRoad > 0
      ? Math.min(maxBoxesBySpace, maxBoxesByPayload, maxBoxesByRoad)
      : 0;
  const maxBySpaceAndPayload =
    fitPossible && maxBoxesByPayload > 0
      ? Math.min(maxBoxesBySpace, maxBoxesByPayload)
      : 0;
  const containersBySpaceAndPayload =
    safeQuantity === 0
      ? 0
      : maxBySpaceAndPayload > 0
        ? Math.ceil(safeQuantity / maxBySpaceAndPayload)
        : 0;
  const containersRequired =
    safeQuantity === 0 || maxBoxesPerContainer === 0
      ? 0
      : Math.ceil(safeQuantity / maxBoxesPerContainer);
  const loadedBoxesFirstContainer = Math.min(safeQuantity, maxBoxesPerContainer);
  const totalContainerVolume = container.volumeM3 * containersRequired;
  const totalPayloadCapacity = container.payloadKg * containersRequired;
  const unrestrictedLoad = Math.min(safeQuantity, maxBySpaceAndPayload);
  const roadStatus: StowageResult["roadStatus"] =
    safeQuantity > 0 && fitPossible && maxBoxesByRoad === 0
      ? "exceeded"
      : unrestrictedLoad > maxBoxesByRoad
        ? "capped"
        : "ok";

  const diagnosis: StowageResult["diagnosis"] = roadStatus !== "ok"
    ? "road"
    : !fitPossible || maxBoxesBySpace < maxBoxesByPayload
      ? "volume"
      : "weight";

  return {
    totalVolumeM3,
    totalWeightKg,
    totalWeightTonnes,
    stowageFactorM3PerTonne:
      totalWeightTonnes > 0 ? totalVolumeM3 / totalWeightTonnes : 0,
    boxesByFloor,
    stackLevels,
    fitPossible,
    maxBoxesBySpace,
    maxBoxesByPayload,
    maxBoxesByRoad,
    maxBoxesPerContainer,
    containersBySpaceAndPayload,
    containersRequired,
    loadedBoxesFirstContainer,
    volumeUtilizationPct:
      safeQuantity > 0 && totalContainerVolume > 0
        ? (totalVolumeM3 / totalContainerVolume) * 100
        : 0,
    payloadUtilizationPct:
      safeQuantity > 0 && totalPayloadCapacity > 0
        ? (totalWeightKg / totalPayloadCapacity) * 100
        : 0,
    firstContainerWeightKg: loadedBoxesFirstContainer * grossWeightKg,
    diagnosis,
    roadStatus,
    unitGrossKg: loadedBoxesFirstContainer * grossWeightKg + container.tareKg,
    unrestrictedUnitGrossKg: unrestrictedLoad * grossWeightKg + container.tareKg,
    floorPlacements,
  };
}
