import type { ContainerId } from "@/lib/containers";
import type { CargoDimensionsCm } from "@/lib/stowage";

export type ShipmentPreset = {
  id: string;
  name: string;
  route: string;
  containerId: ContainerId;
  dimensions: CargoDimensionsCm;
  grossWeightKg: number;
  quantity: number;
  stackable: boolean;
  maxStackHeightCm: number;
  goodsValueUsd: number;
  fclFreightUsd: number;
  lclRateUsdPerWm: number;
  transitDays: number;
  cashConversionDays: number;
  waccPct: number;
};

export const PRESETS: ShipmentPreset[] = [
  {
    id: "coffee",
    name: "Exportación Café Excelso en Sacos/Cajas",
    route: "Santa Marta → Hamburgo",
    containerId: "20GP",
    dimensions: { lengthCm: 60, widthCm: 40, heightCm: 35 },
    grossWeightKg: 60,
    quantity: 420,
    stackable: true,
    maxStackHeightCm: 210,
    goodsValueUsd: 115_000,
    fclFreightUsd: 2_450,
    lclRateUsdPerWm: 135,
    transitDays: 22,
    cashConversionDays: 65,
    waccPct: 13.5,
  },
  {
    id: "appliances",
    name: "Importación Electrodomésticos Línea Blanca",
    route: "Ningbo → Cartagena",
    containerId: "40HC",
    dimensions: { lengthCm: 85, widthCm: 80, heightCm: 115 },
    grossWeightKg: 48,
    quantity: 145,
    stackable: false,
    maxStackHeightCm: 115,
    goodsValueUsd: 68_000,
    fclFreightUsd: 4_100,
    lclRateUsdPerWm: 110,
    transitDays: 38,
    cashConversionDays: 95,
    waccPct: 14.2,
  },
  {
    id: "plastics",
    name: "Importación Insumos Plásticos / Empaques",
    route: "Houston → Barranquilla",
    containerId: "20GP",
    dimensions: { lengthCm: 70, widthCm: 50, heightCm: 50 },
    grossWeightKg: 32,
    quantity: 180,
    stackable: true,
    maxStackHeightCm: 200,
    goodsValueUsd: 34_000,
    fclFreightUsd: 1_950,
    lclRateUsdPerWm: 98,
    transitDays: 12,
    cashConversionDays: 55,
    waccPct: 12.8,
  },
];
