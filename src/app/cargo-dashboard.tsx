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
  type ContainerId,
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
                min={MIN_CARTON_CM}
                suffix="cm"
                onChange={(value) => updateDimension(key, value)}
              />
            ))}
          </div>
          {dimensionFields.map(({ key, label }) => (
            <label key={key} className="dimension-slider">
              <span>{label}</span>
              <input
                type="range"
                aria-label={`Ajustar ${label.toLowerCase()} de la caja`}
                min={MIN_CARTON_CM}
                max={key === "heightCm" ? 250 : 200}
                value={shipment.dimensions[key]}
                onChange={(event) => updateDimension(key, Number(event.target.value))}
              />
            </label>
          ))}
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
              value={finance.fclFeasible ? number.format(stowage.containersRequired) : "No cabe"}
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
                <span className={`diagnosis-badge diagnosis-${stowage.diagnosis}`}>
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
                  {finance.fclFeasible ? "flete / caja" : "flete LCL / caja"}
                </>
              }
            />
            <Kpi
              label="CAPITAL EN TRÁNSITO"
              value={formatCurrency(finance.transitCapitalCostUsd)}
              detail={
                <>
                Costo de {formatCurrency(shipment.goodsValueUsd)} inmovilizados{" "}
                {number.format(shipment.transitDays)} días (promedio anual{" "}
                {formatCurrency(finance.averageCapitalInTransitUsd)})
                </>
              }
            />
            <Kpi
              label="PUNTO DE EQUILIBRIO"
              value={finance.fclFeasible ? `${decimal.format(finance.breakEvenVolumeM3)} m³` : "Sin FCL"}
              detail={
                finance.fclFeasible ? (
                  <>
                    {finance.recommendedMode} óptimo, ahorro{" "}
                    <span className="text-emerald-300">{formatCurrency(finance.savingsUsd)}</span>
                  </>
                ) : (
                  "La caja no puede cargarse en este equipo"
                )
              }
            />
          </section>

          {stowage.roadLimitExceeded && stowage.containersRequired > 0 && (
            <div className="road-alert" role="status">
              <strong>Alerta vial Colombia</strong>
              <span>
                {number.format(stowage.totalWeightTonnes)} t supera la referencia de
                24,5 t por tractocamión 3S2 / 3S3. Planifica{" "}
                {number.format(stowage.containersRequired)} unidades de carga vial.
              </span>
            </div>
          )}

          <LoadViewer
            container={container}
            dimensions={shipment.dimensions}
            grossWeightKg={shipment.grossWeightKg}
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
