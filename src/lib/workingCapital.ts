import type { ContainerSpec } from "@/lib/containers";
import type { StowageResult } from "@/lib/stowage";

export type WorkingCapitalInput = {
  goodsValueUsd: number;
  fclFreightUsd: number;
  lclRateUsdPerWm: number;
  transitDays: number;
  cashConversionDays: number;
  waccPct: number;
  quantity: number;
  container: ContainerSpec;
  stowage: StowageResult;
};

export type WorkingCapitalResult = {
  transitCapitalCostUsd: number;
  cashConversionCapitalCostUsd: number;
  totalCapitalCostUsd: number;
  lclLogisticsUsd: number;
  fclLogisticsUsd: number;
  lclTotalCostUsd: number;
  fclTotalCostUsd: number;
  recommendedMode: "LCL" | "FCL";
  breakEvenVolumeM3: number;
  savingsUsd: number;
  costPerUnitUsd: number;
  freightPerUnitUsd: number;
  wmPerShipment: number;
  densityTonnesPerM3: number;
  /** false cuando ninguna caja puede cargarse en el equipo elegido (FCL no aplica). */
  fclFeasible: boolean;
  /** Mercancía inmovilizada en tránsito, ponderada a un año (USD-año). */
  averageCapitalInTransitUsd: number;
};

export function calculateWorkingCapital(
  input: WorkingCapitalInput,
): WorkingCapitalResult {
  const dailyCapitalRate = Math.max(0, input.waccPct) / 100 / 360;
  const transitCapitalCostUsd =
    input.goodsValueUsd * dailyCapitalRate * Math.max(0, input.transitDays);
  const cashConversionCapitalCostUsd =
    input.goodsValueUsd *
    dailyCapitalRate *
    Math.max(0, input.cashConversionDays);
  const totalCapitalCostUsd =
    transitCapitalCostUsd + cashConversionCapitalCostUsd;
  const wmPerShipment = Math.max(
    input.stowage.totalVolumeM3,
    input.stowage.totalWeightTonnes,
  );
  const lclLogisticsUsd = wmPerShipment * Math.max(0, input.lclRateUsdPerWm);
  const fclLogisticsUsd =
    Math.max(0, input.fclFreightUsd) * input.stowage.containersRequired;
  const lclTotalCostUsd = lclLogisticsUsd + totalCapitalCostUsd;
  const fclTotalCostUsd = fclLogisticsUsd + totalCapitalCostUsd;
  const fclFeasible =
    input.quantity <= 0 || input.stowage.containersRequired > 0;
  const recommendedMode =
    !fclFeasible || lclTotalCostUsd < fclTotalCostUsd ? "LCL" : "FCL";
  const totalSelectedCost =
    recommendedMode === "LCL" ? lclTotalCostUsd : fclTotalCostUsd;
  const densityTonnesPerM3 =
    input.stowage.totalVolumeM3 > 0
      ? input.stowage.totalWeightTonnes / input.stowage.totalVolumeM3
      : 0;
  const lclRatePerM3 =
    Math.max(1, densityTonnesPerM3) * Math.max(0, input.lclRateUsdPerWm);
  const activeContainerCount = Math.max(1, input.stowage.containersRequired);

  return {
    transitCapitalCostUsd,
    cashConversionCapitalCostUsd,
    totalCapitalCostUsd,
    lclLogisticsUsd,
    fclLogisticsUsd,
    lclTotalCostUsd,
    fclTotalCostUsd,
    recommendedMode,
    breakEvenVolumeM3:
      lclRatePerM3 > 0
        ? (input.fclFreightUsd * activeContainerCount) / lclRatePerM3
        : 0,
    savingsUsd: Math.abs(lclTotalCostUsd - fclTotalCostUsd),
    costPerUnitUsd:
      input.quantity > 0 ? totalSelectedCost / input.quantity : 0,
    freightPerUnitUsd:
      input.quantity > 0
        ? (recommendedMode === "LCL" ? lclLogisticsUsd : fclLogisticsUsd) /
          input.quantity
        : 0,
    fclFeasible,
    averageCapitalInTransitUsd:
      (input.goodsValueUsd * Math.max(0, input.transitDays)) / 360,
    wmPerShipment,
    densityTonnesPerM3,
  };
}

export type ComparisonPoint = {
  volumeM3: number;
  lclTotalUsd: number;
  fclTotalUsd: number;
};

export function buildComparisonCurve(
  input: WorkingCapitalInput,
): ComparisonPoint[] {
  const points: ComparisonPoint[] = [];
  const density = Math.max(1, input.stowage.totalWeightTonnes /
    Math.max(input.stowage.totalVolumeM3, 0.001));
  const capitalCostPerM3 =
    input.stowage.totalVolumeM3 > 0
      ? (input.goodsValueUsd / input.stowage.totalVolumeM3) *
        (Math.max(0, input.waccPct) / 100 / 360) *
        (Math.max(0, input.transitDays) +
          Math.max(0, input.cashConversionDays))
      : 0;
  const volumePerBox =
    input.quantity > 0
      ? input.stowage.totalVolumeM3 / input.quantity
      : 0;

  for (let volumeM3 = 5; volumeM3 <= 75; volumeM3 += 5) {
    const boxes = volumePerBox > 0 ? Math.ceil(volumeM3 / volumePerBox) : 0;
    const containers =
      volumePerBox > 0 && input.stowage.maxBoxesPerContainer > 0
        ? Math.max(
            1,
            Math.ceil(boxes / input.stowage.maxBoxesPerContainer),
          )
        : Math.max(1, Math.ceil(volumeM3 / input.container.volumeM3));
    const lclLogisticsUsd =
      volumeM3 * density * Math.max(0, input.lclRateUsdPerWm);
    const fclLogisticsUsd = containers * Math.max(0, input.fclFreightUsd);
    const capitalCost = capitalCostPerM3 * volumeM3;
    points.push({
      volumeM3,
      lclTotalUsd: lclLogisticsUsd + capitalCost,
      fclTotalUsd: fclLogisticsUsd + capitalCost,
    });
  }

  return points;
}
