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
  roadLimitExceeded: boolean;
  floorPlacements: FloorPlacement[];
};

function findFloorPlacements(
  containerLengthCm: number,
  containerWidthCm: number,
  cartonLengthCm: number,
  cartonWidthCm: number,
): FloorPlacement[] {
  const lengthwiseColumns = Math.floor(containerLengthCm / cartonLengthCm);
  const crosswiseColumns = Math.floor(containerLengthCm / cartonWidthCm);
  const maxLengthwiseRows = Math.floor(containerWidthCm / cartonWidthCm);
  const maxCrosswiseRows = Math.floor(containerWidthCm / cartonLengthCm);

  let bestLengthwiseRows = 0;
  let bestCrosswiseRows = 0;
  let bestCount = 0;

  for (let lengthwiseRows = 0; lengthwiseRows <= maxLengthwiseRows; lengthwiseRows += 1) {
    for (let crosswiseRows = 0; crosswiseRows <= maxCrosswiseRows; crosswiseRows += 1) {
      const usedWidth =
        lengthwiseRows * cartonWidthCm + crosswiseRows * cartonLengthCm;
      if (usedWidth > containerWidthCm) continue;

      const count =
        lengthwiseRows * lengthwiseColumns +
        crosswiseRows * crosswiseColumns;
      if (count > bestCount) {
        bestCount = count;
        bestLengthwiseRows = lengthwiseRows;
        bestCrosswiseRows = crosswiseRows;
      }
    }
  }

  const placements: FloorPlacement[] = [];
  let yCm = 0;

  for (let row = 0; row < bestLengthwiseRows; row += 1) {
    for (let column = 0; column < lengthwiseColumns; column += 1) {
      placements.push({
        xCm: column * cartonLengthCm,
        yCm,
        lengthCm: cartonLengthCm,
        widthCm: cartonWidthCm,
      });
    }
    yCm += cartonWidthCm;
  }

  for (let row = 0; row < bestCrosswiseRows; row += 1) {
    for (let column = 0; column < crosswiseColumns; column += 1) {
      placements.push({
        xCm: column * cartonWidthCm,
        yCm,
        lengthCm: cartonWidthCm,
        widthCm: cartonLengthCm,
      });
    }
    yCm += cartonLengthCm;
  }

  return placements;
}

export function calculateStowage(input: StowageInput): StowageResult {
  const { dimensions, container, quantity, grossWeightKg } = input;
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
    ? Math.max(1, Math.floor(stackHeightCm / dimensions.heightCm))
    : 1;
  const fitPossible = boxesByFloor > 0 && dimensions.heightCm <= containerHeightCm;
  const maxBoxesBySpace = fitPossible ? boxesByFloor * stackLevels : 0;
  const maxBoxesByPayload =
    grossWeightKg > 0 ? Math.floor(container.payloadKg / grossWeightKg) : maxBoxesBySpace;
  const maxBoxesByRoad =
    grossWeightKg > 0
      ? Math.floor(ROAD_PAYLOAD_LIMIT_KG / grossWeightKg)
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
  const roadLimitExceeded =
    totalWeightKg > ROAD_PAYLOAD_LIMIT_KG && safeQuantity > 0;

  const diagnosis: StowageResult["diagnosis"] = roadLimitExceeded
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
    roadLimitExceeded,
    floorPlacements,
  };
}
