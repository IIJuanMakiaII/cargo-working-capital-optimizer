"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CONTAINERS,
  ROAD_PAYLOAD_LIMIT_KG,
  type ContainerId,
} from "@/lib/containers";
import { calculateStowage } from "@/lib/stowage";
import {
  buildComparisonCurve,
  calculateWorkingCapital,
} from "@/lib/workingCapital";
import { PRESETS, type ShipmentPreset } from "@/data/presets";

type ShipmentState = Omit<ShipmentPreset, "id" | "name" | "route">;
type NumericField = Exclude<keyof ShipmentState, "containerId" | "dimensions" | "stackable">;
type DimensionField = keyof ShipmentState["dimensions"];

const initialPreset = PRESETS[0];
const waccScenarios = [10, 13, 16, 19] as const;
const numericFields: { key: NumericField; label: string; step?: number }[] = [
  { key: "grossWeightKg", label: "Peso bruto por caja", step: 0.1 },
  { key: "quantity", label: "Cantidad de cajas", step: 1 },
  { key: "maxStackHeightCm", label: "Altura máxima apilada", step: 1 },
  { key: "goodsValueUsd", label: "Valor mercancía (USD)", step: 100 },
  { key: "fclFreightUsd", label: "Flete FCL / contenedor (USD)", step: 10 },
  { key: "lclRateUsdPerWm", label: "Tarifa LCL (USD / W-M)", step: 1 },
  { key: "transitDays", label: "Tránsito + nacionalización (días)", step: 1 },
  { key: "cashConversionDays", label: "Inventario + cartera / CCC (días)", step: 1 },
  { key: "waccPct", label: "WACC anual (%)", step: 0.1 },
];
const dimensionFields: { key: DimensionField; label: string }[] = [
  { key: "lengthCm", label: "Largo" },
  { key: "widthCm", label: "Ancho" },
  { key: "heightCm", label: "Alto" },
];

const currency = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const currencyPrecise = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const number = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const decimal = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

function formatCurrency(value: number, precise = false) {
  return (precise ? currencyPrecise : currency).format(value);
}

function formatPercent(value: number) {
  return `${decimal.format(value)}%`;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { color?: string; name?: string; value?: number }[];
  label?: number;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip">
      <p className="mb-2 text-xs text-slate-400">{number.format(label ?? 0)} m³</p>
      {payload.map((entry) => (
        <p key={entry.name} className="mb-1 text-sm font-medium text-slate-50">
          <span
            className="mr-2 inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          {entry.name}: {formatCurrency(entry.value ?? 0)}
        </p>
      ))}
    </div>
  );
}

function NumericInput({
  label,
  value,
  step = 1,
  onChange,
  suffix,
  min = 0,
}: {
  label: string;
  value: number;
  step?: number;
  onChange: (value: number) => void;
  suffix?: string;
  min?: number;
}) {
  return (
    <label className="control-field">
      <span>{label}</span>
      <span className="input-shell">
        <input
          aria-label={label}
          type="number"
          min={min}
          step={step}
          value={value}
          onChange={(event) => onChange(Math.max(min, Number(event.target.value) || 0))}
        />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </span>
    </label>
  );
}

function Kpi({
  label,
  value,
  detail,
  accent = false,
  stacked = false,
}: {
  label: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  accent?: boolean;
  stacked?: boolean;
}) {
  return (
    <article className="kpi-panel">
      <p className="kpi-label">{label}</p>
      <p
        className={`kpi-value tabular-nums ${accent ? "text-cyan-300" : ""} ${
          stacked ? "kpi-value-stacked" : ""
        }`}
      >
        {value}
      </p>
      <div className="kpi-detail">{detail}</div>
    </article>
  );
}

function ContainerSketch({
  containerId,
  dimensions,
  stowage,
}: {
  containerId: ContainerId;
  dimensions: ShipmentState["dimensions"];
  stowage: ReturnType<typeof calculateStowage>;
}) {
  const container = CONTAINERS[containerId];
  const containerLengthCm = container.internal.lengthM * 100;
  const containerWidthCm = container.internal.widthM * 100;
  const containerHeightCm = container.internal.heightM * 100;
  const displayCount = Math.min(stowage.loadedBoxesFirstContainer, 600);
  const floorCount = stowage.floorPlacements.length;
  const visibleLevels = Math.max(1, Math.min(stowage.stackLevels, 8));
  const drawnBoxes = Array.from({ length: displayCount }, (_, index) => {
    const placement = stowage.floorPlacements[index % Math.max(1, floorCount)];
    const level = Math.floor(index / Math.max(1, floorCount));
    return { placement, level, index };
  });
  const diagramWidth = 680;
  const sideHeight = 176;
  const topHeight = 148;
  const sideScaleX = diagramWidth / containerLengthCm;
  const sideScaleY = 116 / containerHeightCm;
  const topScaleX = diagramWidth / containerLengthCm;
  const topScaleY = 94 / containerWidthCm;
  const firstContainerVolumeM3 =
    (dimensions.lengthCm * dimensions.widthCm * dimensions.heightCm * displayCount) /
    1_000_000;
  const firstContainerVolumeUtilizationPct =
    container.volumeM3 > 0
      ? (firstContainerVolumeM3 / container.volumeM3) * 100
      : 0;
  const firstContainerPayloadUtilizationPct =
    container.payloadKg > 0
      ? (stowage.firstContainerWeightKg / container.payloadKg) * 100
      : 0;
  const occupiedHeightCm = Math.min(
    containerHeightCm,
    dimensions.heightCm * visibleLevels,
  );

  return (
    <div className="panel overflow-hidden">
      <div className="section-heading">
        <div>
          <h2 className="section-title">Plano de carga ISO</h2>
          <p className="section-subtitle">
            {container.name} · vista lateral y planta · medidas interiores a escala
          </p>
        </div>
        <span className="status-chip">1.er contenedor / {stowage.containersRequired}</span>
      </div>
      <div className="grid gap-5 p-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <div className="min-w-0">
          <div className="diagram-caption">
            <span>ALZADO LATERAL</span>
            <span>Altura ocupada: {decimal.format(occupiedHeightCm / 100)} m</span>
          </div>
          <svg
            aria-label={`Vista lateral del ${container.name} con cajas estibadas`}
            className="diagram-svg"
            viewBox={`0 0 ${diagramWidth + 32} ${sideHeight}`}
            role="img"
          >
            <defs>
              <pattern id="side-grid" width="17" height="17" patternUnits="userSpaceOnUse">
                <path d="M 17 0 L 0 0 0 17" fill="none" stroke="#142238" strokeWidth="1" />
              </pattern>
            </defs>
            <rect x="16" y="12" width={diagramWidth} height="132" fill="url(#side-grid)" />
            <rect
              x="16"
              y="12"
              width={diagramWidth}
              height="132"
              fill="none"
              stroke="#52647d"
              strokeWidth="2"
            />
            {drawnBoxes.map(({ placement, level, index }) => (
              <rect
                key={`side-${index}`}
                x={16 + placement.xCm * sideScaleX + 1}
                y={144 - (level + 1) * dimensions.heightCm * sideScaleY}
                width={Math.max(1, placement.lengthCm * sideScaleX - 2)}
                height={Math.max(1, dimensions.heightCm * sideScaleY - 2)}
                fill={index % 2 === 0 ? "#0e7490" : "#155e75"}
                stroke="#67e8f9"
                strokeOpacity="0.75"
                strokeWidth="1"
              />
            ))}
            <line
              x1="20"
              x2={diagramWidth + 12}
              y1="145"
              y2="145"
              stroke="#94a3b8"
              strokeWidth="2"
            />
            <text x="20" y="164" fill="#64748b" fontSize="12">
              0 m
            </text>
            <text x={diagramWidth - 32} y="164" fill="#64748b" fontSize="12">
              {decimal.format(container.internal.lengthM)} m
            </text>
          </svg>

          <div className="diagram-caption mt-5">
            <span>PLANTA SUPERIOR</span>
            <span>
              {number.format(stowage.loadedBoxesFirstContainer)} cajas ·{" "}
              {number.format(stowage.floorPlacements.length)} por nivel
            </span>
          </div>
          <svg
            aria-label={`Planta superior con ${number.format(stowage.loadedBoxesFirstContainer)} cajas en el primer contenedor`}
            className="diagram-svg"
            viewBox={`0 0 ${diagramWidth + 32} ${topHeight}`}
            role="img"
          >
            <defs>
              <pattern id="top-grid" width="17" height="17" patternUnits="userSpaceOnUse">
                <path d="M 17 0 L 0 0 0 17" fill="none" stroke="#142238" strokeWidth="1" />
              </pattern>
            </defs>
            <rect x="16" y="12" width={diagramWidth} height="104" fill="url(#top-grid)" />
            <rect
              x="16"
              y="12"
              width={diagramWidth}
              height="104"
              fill="none"
              stroke="#52647d"
              strokeWidth="2"
            />
            {drawnBoxes.slice(0, floorCount).map(({ placement, index }) => (
              <rect
                key={`top-${index}`}
                x={16 + placement.xCm * topScaleX + 1}
                y={12 + placement.yCm * topScaleY + 1}
                width={Math.max(1, placement.lengthCm * topScaleX - 2)}
                height={Math.max(1, placement.widthCm * topScaleY - 2)}
                fill={index % 2 === 0 ? "#0e7490" : "#155e75"}
                stroke="#67e8f9"
                strokeOpacity="0.8"
                strokeWidth="1"
              />
            ))}
            <text x="20" y="136" fill="#64748b" fontSize="12">
              Ancho útil {decimal.format(containerWidthCm / 100)} m
            </text>
          </svg>
          <p className="mt-2 text-xs text-slate-500">
            El área sin cajas representa espacio libre; la estiba dibujada usa el
            patrón de orientación de mayor capacidad en planta.
          </p>
        </div>

        <div className="flex flex-col justify-between gap-6 border-t border-slate-800 pt-5 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-200">Ocupación del contenedor</h3>
              <span className="text-xs text-slate-500">1.er contenedor</span>
            </div>
            <div className="mt-5 space-y-5">
              <div>
                <div className="mb-2 flex justify-between text-xs">
                  <span className="text-slate-400">Volumen utilizado</span>
                  <span className="tabular-nums text-slate-100">
                    {formatPercent(firstContainerVolumeUtilizationPct)}
                  </span>
                </div>
                <div className="meter-track" aria-label="Ocupación volumétrica">
                  <div
                    className="meter-fill bg-cyan-400"
                    style={{
                      width: `${Math.min(firstContainerVolumeUtilizationPct, 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-2 flex justify-between text-xs">
                  <span className="text-slate-400">Payload utilizado</span>
                  <span className="tabular-nums text-slate-100">
                    {formatPercent(firstContainerPayloadUtilizationPct)}
                  </span>
                </div>
                <div
                  className="meter-track relative"
                  aria-label="Utilización de peso útil con límite vial colombiano"
                >
                  <div
                    className="meter-fill bg-amber-400"
                    style={{
                      width: `${Math.min(firstContainerPayloadUtilizationPct, 100)}%`,
                    }}
                  />
                  <span
                    className="road-marker"
                    style={{
                      left: `${Math.min(
                        (ROAD_PAYLOAD_LIMIT_KG / container.payloadKg) * 100,
                        99,
                      )}%`,
                    }}
                    title="Límite vial de referencia: 24,5 t"
                  />
                </div>
                <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  <span className="inline-block h-2 w-0.5 bg-rose-400" />
                  Línea roja: 24,5 t carga útil vial
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="metric-inset">
              <span className="metric-inset-label">Carga en 1.er contenedor</span>
              <strong className="tabular-nums">
                {number.format(stowage.firstContainerWeightKg / 1000)} t
              </strong>
            </div>
            <div className="metric-inset">
              <span className="metric-inset-label">Altura libre estimada</span>
              <strong className="tabular-nums">
                {decimal.format(
                  Math.max(0, containerHeightCm - occupiedHeightCm) / 100,
                )}{" "}
                m
              </strong>
            </div>
          </div>
          {!stowage.fitPossible ? (
            <p className="inline-notice notice-amber">
              La caja excede las dimensiones interiores de este contenedor. Ajusta
              la caja o selecciona otro equipo ISO para calcular la estiba.
            </p>
          ) : stowage.maxBoxesPerContainer === 0 ? (
            <p className="inline-notice notice-amber">
              El peso de una caja supera el payload disponible o la referencia vial
              de 24,5 t. Ajusta el peso o revisa el plan de transporte.
            </p>
          ) : stowage.roadLimitExceeded ? (
            <p className="inline-notice notice-amber">
              La carga total supera 24,5 t; el cálculo distribuye la operación
              entre {stowage.containersRequired} contenedores para mantener la
              referencia vial por unidad.
            </p>
          ) : (
            <p className="inline-notice notice-cyan">
              El peso total permanece bajo la referencia vial de 24,5 t.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CargoDashboard() {
  const [presetId, setPresetId] = useState(initialPreset.id);
  const [shipment, setShipment] = useState<ShipmentState>({
    containerId: initialPreset.containerId,
    dimensions: { ...initialPreset.dimensions },
    grossWeightKg: initialPreset.grossWeightKg,
    quantity: initialPreset.quantity,
    stackable: initialPreset.stackable,
    maxStackHeightCm: initialPreset.maxStackHeightCm,
    goodsValueUsd: initialPreset.goodsValueUsd,
    fclFreightUsd: initialPreset.fclFreightUsd,
    lclRateUsdPerWm: initialPreset.lclRateUsdPerWm,
    transitDays: initialPreset.transitDays,
    cashConversionDays: initialPreset.cashConversionDays,
    waccPct: initialPreset.waccPct,
  });
  const selectedPreset = PRESETS.find((preset) => preset.id === presetId) ?? initialPreset;
  const container = CONTAINERS[shipment.containerId];
  const stowage = useMemo(
    () =>
      calculateStowage({
        dimensions: shipment.dimensions,
        grossWeightKg: shipment.grossWeightKg,
        quantity: shipment.quantity,
        stackable: shipment.stackable,
        maxStackHeightCm: shipment.maxStackHeightCm,
        container,
      }),
    [container, shipment],
  );
  const financialInput = useMemo(
    () => ({
      goodsValueUsd: shipment.goodsValueUsd,
      fclFreightUsd: shipment.fclFreightUsd,
      lclRateUsdPerWm: shipment.lclRateUsdPerWm,
      transitDays: shipment.transitDays,
      cashConversionDays: shipment.cashConversionDays,
      waccPct: shipment.waccPct,
      quantity: shipment.quantity,
      container,
      stowage,
    }),
    [container, shipment, stowage],
  );
  const finance = useMemo(
    () => calculateWorkingCapital(financialInput),
    [financialInput],
  );
  const comparisonCurve = useMemo(
    () => buildComparisonCurve(financialInput),
    [financialInput],
  );
  const diagnosisText = {
    volume: "Se cubica por volumen",
    weight: "Se cubica por peso",
    road: "Excede límite vial en Colombia (>24,5 t)",
  }[stowage.diagnosis];
  const badgeDiagnosisText =
    stowage.diagnosis === "road"
      ? "Excede límite vial (24,5 t)"
      : diagnosisText;
  const nearestWaccScenario = waccScenarios.reduce((closest, candidate) =>
    Math.abs(candidate - shipment.waccPct) < Math.abs(closest - shipment.waccPct)
      ? candidate
      : closest,
  );

  function applyPreset(preset: ShipmentPreset) {
    setPresetId(preset.id);
    setShipment({
      containerId: preset.containerId,
      dimensions: { ...preset.dimensions },
      grossWeightKg: preset.grossWeightKg,
      quantity: preset.quantity,
      stackable: preset.stackable,
      maxStackHeightCm: preset.maxStackHeightCm,
      goodsValueUsd: preset.goodsValueUsd,
      fclFreightUsd: preset.fclFreightUsd,
      lclRateUsdPerWm: preset.lclRateUsdPerWm,
      transitDays: preset.transitDays,
      cashConversionDays: preset.cashConversionDays,
      waccPct: preset.waccPct,
    });
  }

  function updateField(key: NumericField, value: number) {
    setShipment((current) => ({ ...current, [key]: value }));
  }

  function updateDimension(key: DimensionField, value: number) {
    setShipment((current) => ({
      ...current,
      dimensions: { ...current.dimensions, [key]: value },
    }));
  }

  return (
    <main className="dashboard-shell">
      <aside className="parameter-sidebar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <p className="brand-name">CARGO</p>
            <p className="brand-subtitle">WORKING CAPITAL</p>
          </div>
        </div>

        <div className="sidebar-heading">
          <h1>Parámetros de carga</h1>
          <span>MODELO ACTIVO</span>
        </div>

        <label className="control-field">
          <span>Caso de comercio exterior</span>
          <select
            value={presetId}
            onChange={(event) => {
              const preset = PRESETS.find((item) => item.id === event.target.value);
              if (preset) applyPreset(preset);
            }}
          >
            {PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </label>

        <div className="route-strip">
          <span>ORIGEN → DESTINO</span>
          <strong>{selectedPreset.route}</strong>
        </div>

        <label className="control-field">
          <span>Contenedor ISO 668</span>
          <select
            value={shipment.containerId}
            onChange={(event) => {
              const nextContainerId = event.target.value;
              if (nextContainerId in CONTAINERS) {
                setShipment((current) => ({
                  ...current,
                  containerId: nextContainerId as ContainerId,
                }));
              }
            }}
          >
            {Object.values(CONTAINERS).map((item) => (
              <option key={item.id} value={item.id}>
                {item.id} · {item.name}
              </option>
            ))}
          </select>
        </label>

        <div className="sidebar-section">
          <h2>Dimensión de caja</h2>
          <div className="grid grid-cols-3 gap-2">
            {dimensionFields.map(({ key, label }) => (
              <NumericInput
                key={key}
                label={label}
                value={shipment.dimensions[key]}
                step={1}
                min={0.1}
                suffix="cm"
                onChange={(value) => updateDimension(key, value)}
              />
            ))}
          </div>
          <div className="mt-3">
            <NumericInput
              label="Peso bruto por caja"
              value={shipment.grossWeightKg}
              step={0.1}
              min={0.1}
              suffix="kg"
              onChange={(value) => updateField("grossWeightKg", value)}
            />
          </div>
          <div className="mt-3">
            <NumericInput
              label="Cantidad de cajas"
              value={shipment.quantity}
              step={1}
              onChange={(value) => updateField("quantity", Math.floor(value))}
            />
          </div>
        </div>

        <div className="stack-toggle">
          <div>
            <strong>Permite apilamiento</strong>
            <span>{shipment.stackable ? "Carga apilable" : "Un solo nivel"}</span>
          </div>
          <input
            aria-label="Permite apilamiento"
            type="checkbox"
            checked={shipment.stackable}
            onChange={(event) =>
              setShipment((current) => ({
                ...current,
                stackable: event.target.checked,
              }))
            }
          />
        </div>
        {shipment.stackable && (
          <NumericInput
            label="Altura máxima de apilado"
            value={shipment.maxStackHeightCm}
            step={1}
            suffix="cm"
            onChange={(value) => updateField("maxStackHeightCm", value)}
          />
        )}

        <div className="sidebar-section">
          <h2>Capital y tarifas</h2>
          {numericFields
            .filter(({ key }) => !["grossWeightKg", "quantity", "maxStackHeightCm"].includes(key))
            .map(({ key, label, step }) => (
              <NumericInput
                key={key}
                label={label}
                value={shipment[key]}
                step={step}
                suffix={
                  key === "goodsValueUsd" ||
                  key === "fclFreightUsd" ||
                  key === "lclRateUsdPerWm"
                    ? "USD"
                    : key === "waccPct"
                      ? "%"
                      : "d"
                }
                onChange={(value) => updateField(key, value)}
              />
            ))}
        </div>

        <p className="sidebar-footnote">
          Estimación de planeación · valida payload, dimensiones y tarifas con el
          transportista antes del embarque.
        </p>
      </aside>

      <div className="dashboard-main">
        <header className="topbar">
          <div>
            <p className="page-context">TORRE DE CONTROL / COMERCIO EXTERIOR</p>
            <h1>Optimizador de Cubicaje ISO y Capital de Trabajo</h1>
          </div>
          <div className="topbar-meta">
            <span className="live-dot" />
            <span>COLOMBIA · PLANIFICACIÓN</span>
          </div>
        </header>

        <section className="workspace-content">
          <section aria-label="Indicadores clave" className="kpi-grid">
            <Kpi
              label="CONTENEDORES REQUERIDOS"
              value={number.format(stowage.containersRequired)}
              detail={
                <>
                  <span className="text-cyan-300">
                    {decimal.format(stowage.stowageFactorM3PerTonne)} m³/t
                  </span>{" "}
                  factor de estiba
                </>
              }
              accent
            />
            <Kpi
              label="OCUPACIÓN VOLUMEN / PESO"
              value={
                <>
                  <span>Vol: {formatPercent(stowage.volumeUtilizationPct)}</span>
                  <span>Peso: {formatPercent(stowage.payloadUtilizationPct)}</span>
                </>
              }
              stacked
              detail={
                <span
                  className={`diagnosis-badge diagnosis-${stowage.diagnosis}`}
                  title={badgeDiagnosisText}
                >
                  {badgeDiagnosisText}
                </span>
              }
            />
            <Kpi
              label="COSTO TOTAL / CAJA"
              value={formatCurrency(finance.costPerUnitUsd, true)}
              detail={
                <>
                  <span className="text-slate-300">{formatCurrency(finance.freightPerUnitUsd, true)}</span>{" "}
                  flete / caja
                </>
              }
            />
            <Kpi
              label="CAPITAL EN TRÁNSITO"
              value={formatCurrency(finance.transitCapitalCostUsd)}
              detail={
                <>
                {formatCurrency(shipment.goodsValueUsd)} mercancía ·{" "}
                {number.format(shipment.transitDays)} días
                </>
              }
            />
            <Kpi
              label="PUNTO DE EQUILIBRIO"
              value={`${decimal.format(finance.breakEvenVolumeM3)} m³`}
              detail={
                <>
                  {finance.recommendedMode} óptimo · ahorro{" "}
                  <span className="text-emerald-300">{formatCurrency(finance.savingsUsd)}</span>
                </>
              }
            />
          </section>

          {stowage.roadLimitExceeded && (
            <div className="road-alert" role="status">
              <strong>Alerta vial Colombia</strong>
              <span>
                {number.format(stowage.totalWeightTonnes)} t supera la referencia de
                24,5 t por tractocamión 3S2 / 3S3. Planifica{" "}
                {number.format(stowage.containersRequired)} unidades de carga vial.
              </span>
            </div>
          )}

          <ContainerSketch
            containerId={shipment.containerId}
            dimensions={shipment.dimensions}
            stowage={stowage}
          />

          <section className="panel chart-panel">
            <div className="section-heading">
              <div>
                <h2 className="section-title">Costo de consolidar vs. cerrar contenedor</h2>
                <p className="section-subtitle">
                  Flete + costo financiero estimado (USD) · W/M según densidad de la carga actual
                </p>
              </div>
              <div className="chart-legend">
                <span><i className="legend-line legend-lcl" /> LCL consolidado</span>
                <span><i className="legend-line legend-fcl" /> FCL contenedor completo</span>
              </div>
            </div>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={comparisonCurve}
                  margin={{ top: 16, right: 20, bottom: 4, left: 8 }}
                >
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 5" vertical={false} />
                  <XAxis
                    dataKey="volumeM3"
                    type="number"
                    domain={[5, 75]}
                    ticks={[5, 15, 25, 35, 45, 55, 65, 75]}
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: "#334155" }}
                    unit=" m³"
                  />
                  <YAxis
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: number) => `$${number.format(value)}`}
                    width={76}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  {finance.breakEvenVolumeM3 >= 5 &&
                    finance.breakEvenVolumeM3 <= 75 && (
                      <ReferenceLine
                        x={finance.breakEvenVolumeM3}
                        stroke="#fb7185"
                        strokeDasharray="4 4"
                        label={{
                          value: `Equilibrio ${decimal.format(finance.breakEvenVolumeM3)} m³`,
                          fill: "#fda4af",
                          fontSize: 12,
                          position: "insideTopRight",
                        }}
                      />
                    )}
                  <Line
                    type="monotone"
                    dataKey="lclTotalUsd"
                    name="LCL"
                    stroke="#22d3ee"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: "#22d3ee", stroke: "#0f172a", strokeWidth: 2 }}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="fclTotalUsd"
                    name="FCL"
                    stroke="#a78bfa"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: "#a78bfa", stroke: "#0f172a", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-footnote">
              <span>
                Equilibrio aproximado con la densidad actual:{" "}
                <strong className="tabular-nums text-slate-200">
                  {decimal.format(finance.breakEvenVolumeM3)} m³
                </strong>
              </span>
              <span>
                Costo de capital incluido: {formatCurrency(finance.totalCapitalCostUsd)}
              </span>
            </div>
          </section>

          <section className="panel sensitivity-panel">
            <div className="section-heading">
              <div>
                <h2 className="section-title">Sensibilidad del costo financiero por caja</h2>
                <p className="section-subtitle">
                  WACC anual × demora adicional en puerto / aduana · USD por unidad
                </p>
              </div>
              <span className="status-chip">BASE: {number.format(shipment.transitDays)} DÍAS</span>
            </div>
            <div className="table-scroll">
              <table className="sensitivity-table">
                <thead>
                  <tr>
                    <th scope="col">WACC</th>
                    {[0, 7, 15, 30].map((delay) => (
                      <th scope="col" key={delay}>
                        +{delay} días
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {waccScenarios.map((wacc) => (
                    <tr key={wacc}>
                      <th scope="row">{wacc}%</th>
                      {[0, 7, 15, 30].map((delay) => {
                        const costPerUnit =
                          shipment.quantity > 0
                            ? (shipment.goodsValueUsd *
                                (wacc / 100 / 360) *
                                (shipment.transitDays +
                                  shipment.cashConversionDays +
                                  delay)) /
                              shipment.quantity
                            : 0;
                        const isBase = wacc === nearestWaccScenario && delay === 0;
                        return (
                          <td key={delay} className={isBase ? "sensitivity-current" : ""}>
                            <span className="tabular-nums">
                              {formatCurrency(costPerUnit, true)}
                            </span>
                            {delay > 0 && (
                              <small className="tabular-nums">
                                +{formatCurrency(
                                  (shipment.goodsValueUsd *
                                    (wacc / 100 / 360) *
                                    delay) /
                                    Math.max(shipment.quantity, 1),
                                  true,
                                )}
                              </small>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Incluye tránsito, CCC y los días adicionales de demora. La erosión
              de margen no se estima porque el margen comercial no forma parte de
              los datos ingresados.
            </p>
          </section>

          <details className="methodology-panel">
            <summary>
              <span>Metodología Logística y Financiera</span>
              <span className="methodology-subtitle">
                ISO 668 · Regla W/M · Ciclo de Conversión de Efectivo
              </span>
            </summary>
            <div className="methodology-content">
              <div>
                <h3>Estiba y cubicaje</h3>
                <p>
                  Se estima la cantidad en planta comparando ambas orientaciones
                  de la caja (L×W y W×L), y después se aplican los niveles
                  apilables dentro de la altura declarada y el volumen útil ISO.
                  La carga máxima por contenedor es el menor valor entre espacio,
                  payload y referencia vial de 24.500 kg.
                </p>
              </div>
              <div>
                <h3>Costo de capital en tránsito</h3>
                <p>
                  Mercancía × (WACC anual ÷ 360) × días de tránsito. El costo del
                  CCC se calcula por separado con los mismos términos y se suma
                  al costo financiero total. La estimación no añade un retraso
                  LCL no proporcionado.
                </p>
              </div>
              <div>
                <h3>Comparación LCL / FCL</h3>
                <p>
                  W/M factura el mayor entre m³ y toneladas métricas. LCL se
                  multiplica por esa unidad; FCL se multiplica por los
                  contenedores calculados. El punto de equilibrio usa la densidad
                  actual y el flete por contenedor; es indicativo y cambia con la
                  mezcla de carga y las cotizaciones reales.
                </p>
              </div>
              <div>
                <h3>Fuentes y límites del modelo</h3>
                <p>
                  Medidas ISO 668 / CSC y límite vial de referencia solicitado
                  para tractocamión 3S2 / 3S3 en Colombia. Los ejemplos son
                  escenarios indicativos y deben validarse contra fichas del
                  equipo, normativa vigente, tolerancias de carga y tarifas del
                  transportista.
                </p>
              </div>
            </div>
          </details>

          <footer className="dashboard-footer">
            <span>CARGO / WORKING CAPITAL</span>
            <span>Modelo de planeación · resultados sujetos a validación operativa</span>
          </footer>
        </section>
      </div>
      <div
        hidden
        aria-hidden="true"
        dangerouslySetInnerHTML={{
          __html:
            "<!-- THESIS: Make cargo capacity and working-capital tradeoffs visible together, not as separate calculator cards. OWN-WORLD: Near-black logistics control room, slate instrument panels, cyan cargo geometry, violet and amber cost signals. STORY: Inspect the shipment, understand the binding constraint, then choose the lower total-cost mode. FIRST VIEWPORT: Parameter rail left; five decision metrics across the top; an ISO loading schematic and cost comparison below. FORM: Operate dashboard, direct specification, single-page control-room staging. -->",
        }}
      />
    </main>
  );
}
