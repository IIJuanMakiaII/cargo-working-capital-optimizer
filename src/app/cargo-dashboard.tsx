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
} from "@/lib/containers";
import { calculateStowage, MIN_CARTON_CM } from "@/lib/stowage";
import LoadViewer from "@/app/load-viewer";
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
      <p className="tooltip-label">{number.format(label ?? 0)} m³</p>
      {payload.map((entry) => (
        <p key={entry.name} className="tooltip-row">
          <span
            className="tooltip-dot"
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
  // El texto en edición se conserva; así "12" no se corrige a mitad de escritura.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="control-field">
      <span>{label}</span>
      <span className="input-shell">
        <input
          aria-label={label}
          type="number"
          min={min}
          step={step}
          value={draft ?? value}
          onChange={(event) => {
            setDraft(event.target.value);
            const next = Number(event.target.value);
            if (event.target.value !== "" && next >= min) onChange(next);
          }}
          onBlur={() => setDraft(null)}
        />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </span>
    </label>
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
  const tonnes = (kg: number) => `${decimal.format(kg / 1000)} t`;
  const unitFigure = `${tonnes(stowage.unitGrossKg)} de 24,5 t por unidad`;
  const roadByStatus = {
    ok: { tone: "ok", badge: "Vial: cumple", figure: unitFigure, notice: null },
    capped: {
      tone: "alert",
      badge: "Vial: recorta la unidad",
      figure: unitFigure,
      notice: `Llena por espacio y payload, cada unidad pesaría ${tonnes(stowage.unrestrictedUnitGrossKg)} con tara. El plan carga ${number.format(stowage.maxBoxesPerContainer)} cajas por contenedor para cumplir 24,5 t.`,
    },
    exceeded: {
      tone: "alert",
      badge: "Excede límite vial",
      figure: "una caja más la tara supera 24,5 t",
      notice: "Ninguna unidad puede salir por carretera con esta caja. Reduce el peso por caja.",
    },
  }[stowage.roadStatus];
  // Sin cajas cargadas no hay unidad que evaluar.
  const road =
    stowage.roadStatus === "ok" && stowage.loadedBoxesFirstContainer === 0
      ? { tone: "alert", badge: "Vial: sin carga", figure: "no hay cajas en la unidad", notice: null }
      : roadByStatus;
  const bindingText = {
    volume: "se cubica por volumen",
    weight: "se cubica por peso",
    road: "manda el límite vial",
  }[stowage.diagnosis];
  const [tab, setTab] = useState<"cargo" | "capital">("cargo");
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
      <header className="ops-header">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <p className="brand-name">Cargo / Working Capital</p>
            <h1>Optimizador de Cubicaje ISO y Capital de Trabajo</h1>
          </div>
        </div>

        <label className="route-picker">
          <span>
            Caso <b>{selectedPreset.route}</b>
          </span>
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

        <div className="pills" role="group" aria-label="Contenedor ISO 668">
          {Object.values(CONTAINERS).map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.name}
              aria-pressed={shipment.containerId === item.id}
              onClick={() => setShipment((current) => ({ ...current, containerId: item.id }))}
            >
              {item.id}
            </button>
          ))}
        </div>

        <p className={`road-badge road-${road.tone}`} role="status">
          <strong>{road.badge}</strong>
          <span className="tabular-nums">{road.figure}</span>
        </p>
      </header>

      <div className="workspace">
        <LoadViewer
          container={container}
          dimensions={shipment.dimensions}
          grossWeightKg={shipment.grossWeightKg}
          stowage={stowage}
        />

        <aside className="panel control-panel" aria-label="Indicadores y parámetros">
          <div className="hero-kpis">
            <div>
              <p className="hero-label">Contenedores</p>
              <p className="hero-value tabular-nums">
                {finance.fclFeasible ? number.format(stowage.containersRequired) : "No cabe"}
              </p>
              <p className="hero-detail">
                {shipment.containerId}, {bindingText}
              </p>
            </div>
            <div>
              <p className="hero-label">Capital en tránsito</p>
              <p className="hero-value tabular-nums">{formatCurrency(finance.transitCapitalCostUsd)}</p>
              <p className="hero-detail">
                Costo de {formatCurrency(shipment.goodsValueUsd)} inmovilizados{" "}
                {number.format(shipment.transitDays)} días
              </p>
            </div>
          </div>

          <dl className="metric-rows tabular-nums">
            <div>
              <dt>Costo total por caja</dt>
              <dd>{formatCurrency(finance.costPerUnitUsd, true)}</dd>
            </div>
            <div>
              <dt>{finance.fclFeasible ? "Flete por caja" : "Flete LCL por caja"}</dt>
              <dd>{formatCurrency(finance.freightPerUnitUsd, true)}</dd>
            </div>
            <div>
              <dt>Ocupación volumen / peso</dt>
              <dd>
                {formatPercent(stowage.volumeUtilizationPct)} / {formatPercent(stowage.payloadUtilizationPct)}
              </dd>
            </div>
            <div>
              <dt>Factor de estiba</dt>
              <dd>{decimal.format(stowage.stowageFactorM3PerTonne)} m³/t</dd>
            </div>
            <div>
              <dt>Capital inmovilizado, promedio anual</dt>
              <dd>{formatCurrency(finance.averageCapitalInTransitUsd)}</dd>
            </div>
            <div>
              <dt>Punto de equilibrio</dt>
              <dd>{finance.fclFeasible ? `${decimal.format(finance.breakEvenVolumeM3)} m³` : "Sin FCL"}</dd>
            </div>
            {finance.fclFeasible && (
              <div>
                <dt>{finance.recommendedMode} es más barato, ahorras</dt>
                <dd className="saving">{formatCurrency(finance.savingsUsd)}</dd>
              </div>
            )}
          </dl>

          {road.notice && <p className="inline-notice notice-alert road-notice">{road.notice}</p>}

          <div className="tabs" role="group" aria-label="Parámetros">
            <button type="button" aria-pressed={tab === "cargo"} onClick={() => setTab("cargo")}>
              1. Carga y Caja
            </button>
            <button type="button" aria-pressed={tab === "capital"} onClick={() => setTab("capital")}>
              2. Tarifas y Capital
            </button>
          </div>

          {tab === "cargo" ? (
            <div className="tab-body">
              <div className="dimension-grid">
                {dimensionFields.map(({ key, label }) => (
                  <div key={key}>
                    <NumericInput
                      label={`${label} de caja`}
                      value={shipment.dimensions[key]}
                      min={MIN_CARTON_CM}
                      suffix="cm"
                      onChange={(value) => updateDimension(key, value)}
                    />
                    <input
                      type="range"
                      aria-label={`Ajustar ${label.toLowerCase()} de la caja`}
                      min={MIN_CARTON_CM}
                      max={key === "heightCm" ? 250 : 200}
                      value={shipment.dimensions[key]}
                      onChange={(event) => updateDimension(key, Number(event.target.value))}
                    />
                  </div>
                ))}
              </div>
              <div className="field-grid">
                <NumericInput
                  label="Peso bruto por caja"
                  value={shipment.grossWeightKg}
                  step={0.1}
                  min={0.1}
                  suffix="kg"
                  onChange={(value) => updateField("grossWeightKg", value)}
                />
                <NumericInput
                  label="Cantidad de cajas"
                  value={shipment.quantity}
                  onChange={(value) => updateField("quantity", Math.floor(value))}
                />
                <label className="stack-toggle">
                  <input
                    type="checkbox"
                    checked={shipment.stackable}
                    onChange={(event) =>
                      setShipment((current) => ({ ...current, stackable: event.target.checked }))
                    }
                  />
                  Permite apilamiento
                </label>
                {shipment.stackable && (
                  <NumericInput
                    label="Altura máxima de apilado"
                    value={shipment.maxStackHeightCm}
                    suffix="cm"
                    onChange={(value) => updateField("maxStackHeightCm", value)}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="tab-body field-grid">
              {numericFields
                .filter(({ key }) => !["grossWeightKg", "quantity", "maxStackHeightCm"].includes(key))
                .map(({ key, label, step }) => (
                  <NumericInput
                    key={key}
                    label={label}
                    value={shipment[key]}
                    step={step}
                    suffix={
                      key === "goodsValueUsd" || key === "fclFreightUsd" || key === "lclRateUsdPerWm"
                        ? "USD"
                        : key === "waccPct"
                          ? "%"
                          : "d"
                    }
                    onChange={(value) => updateField(key, value)}
                  />
                ))}
            </div>
          )}
          <p className="panel-footnote">
            Estimación de planeación. Valida payload, dimensiones y tarifas con el transportista
            antes del embarque.
          </p>
        </aside>
      </div>

      <div className="analysis">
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
                  <CartesianGrid stroke="#d8dee6" strokeDasharray="3 5" vertical={false} />
                  <XAxis
                    dataKey="volumeM3"
                    type="number"
                    domain={[5, 75]}
                    ticks={[5, 15, 25, 35, 45, 55, 65, 75]}
                    tick={{ fill: "#475569", fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: "#94a3b8" }}
                    unit=" m³"
                  />
                  <YAxis
                    tick={{ fill: "#475569", fontSize: 12 }}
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
                        stroke="#ea580c"
                        strokeDasharray="4 4"
                        label={{
                          value: `Equilibrio ${decimal.format(finance.breakEvenVolumeM3)} m³`,
                          fill: "#9a3412",
                          fontSize: 12,
                          position: "insideTopRight",
                        }}
                      />
                    )}
                  <Line
                    type="monotone"
                    dataKey="lclTotalUsd"
                    name="LCL"
                    stroke="#0369a1"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: "#0369a1", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="fclTotalUsd"
                    name="FCL"
                    stroke="#0f172a"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: "#0f172a", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-footnote">
              <span>
                Equilibrio aproximado con la densidad actual:{" "}
                <strong className="tabular-nums chart-figure">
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
            <p className="table-note">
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
                  payload y referencia vial: carga de la unidad más tara no mayor a 24.500 kg.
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
          <span>Modelo de planeación, resultados sujetos a validación operativa</span>
        </footer>
      </div>
    </main>
  );
}
