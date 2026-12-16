"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_YAW, LEVEL_COLORS, MAX_DETAILED_BOXES, drawLoad, type ViewMode } from "@/app/draw-load";
import { ROAD_PAYLOAD_LIMIT_KG, type ContainerSpec } from "@/lib/containers";
import { boxesOnLevel, buildLoadPlan, HALF_LENGTH_SHARE_LIMIT_PCT } from "@/lib/loadPlan";
import { clampDimensions, type CargoDimensionsCm, type StowageResult } from "@/lib/stowage";

const VIEWS: { id: ViewMode; label: string }[] = [
  { id: "iso", label: "3D isométrico" },
  { id: "top", label: "Planta 2D" },
  { id: "side", label: "Alzado 2D" },
];

const LIMIT_TEXT = {
  space: "El espacio limita cada contenedor",
  payload: "El payload del equipo limita cada contenedor",
  road: "El límite vial de 24,5 t (carga + tara) limita cada contenedor",
  none: "Toda la carga cabe en un contenedor",
};

const integer = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const one = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const two = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "Niveles 1, 5, 9": todos los niveles que comparten un color. */
function levelsWithColor(color: number, levels: number) {
  const list: number[] = [];
  for (let level = color + 1; level <= levels; level += LEVEL_COLORS.length) list.push(level);
  if (list.length === 1) return `Nivel ${list[0]}`;
  return `Niveles ${list.length > 4 ? `${list.slice(0, 3).join(", ")}… ${list.at(-1)}` : list.join(", ")}`;
}

function Meter({ label, pct, tone, marker }: { label: string; pct: number; tone: string; marker?: number }) {
  return (
    <div>
      <div className="meter-head">
        <span>{label}</span>
        <span className="tabular-nums">{one.format(pct)}%</span>
      </div>
      <div className="meter-wrap">
        <div className="meter-track">
          <div className={`meter-fill ${tone}`} style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
        {marker !== undefined && <span className="road-marker" style={{ left: `${marker}%` }} />}
      </div>
    </div>
  );
}

export default function LoadViewer({
  container,
  dimensions,
  grossWeightKg,
  stowage,
}: {
  container: ContainerSpec;
  dimensions: CargoDimensionsCm;
  grossWeightKg: number;
  stowage: StowageResult;
}) {
  const plan = useMemo(
    () => buildLoadPlan(container, dimensions, grossWeightKg, stowage),
    [container, dimensions, grossWeightKg, stowage],
  );
  const [mode, setMode] = useState<ViewMode>("iso");
  const [yaw, setYaw] = useState(DEFAULT_YAW);
  // null = mostrar todos los niveles, aunque cambie la carga.
  const [levelChoice, setLevelChoice] = useState<number | null>(null);
  const shownLevels = Math.min(levelChoice ?? plan.levels, plan.levels);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; yaw: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const render = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawLoad(ctx, width, height, plan, { mode, shownLevels, yaw });
    };
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    // Redibuja cuando la fuente de las cotas termina de cargar.
    document.fonts.addEventListener("loadingdone", render);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", render);
    };
  }, [plan, mode, shownLevels, yaw]);

  let shownBoxes = 0;
  for (let level = 0; level < shownLevels; level += 1) shownBoxes += boxesOnLevel(plan, level);

  const carton = clampDimensions(dimensions);
  const volumePct =
    ((plan.boxCount * carton.lengthCm * carton.widthCm * carton.heightCm) /
      1_000_000 /
      container.volumeM3) *
    100;
  const payloadPct = (plan.weight.cargoKg / container.payloadKg) * 100;
  const viewName = VIEWS.find((view) => view.id === mode)!.label;

  return (
    <section className="panel viewer-panel">
      <div className="section-heading">
        <div>
          <h2 className="section-title">Plano de carga ISO</h2>
          <p className="section-subtitle">
            {container.id} {container.name}, interior {two.format(plan.lengthCm / 100)} ×{" "}
            {two.format(plan.widthCm / 100)} × {two.format(plan.heightCm / 100)} m
          </p>
        </div>
        <span className="status-chip">
          {stowage.containersRequired > 0
            ? `Contenedor 1 de ${integer.format(stowage.containersRequired)}`
            : "Sin carga"}
        </span>
      </div>

      <div className="viewer-body">
        <div className="viewer-stage">
          <div className="viewer-toolbar">
            <div className="view-tabs" role="group" aria-label="Vista del contenedor">
              {VIEWS.map((view) => (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={mode === view.id}
                  onClick={() => setMode(view.id)}
                >
                  {view.label}
                </button>
              ))}
            </div>
            {mode === "iso" && (
              <div className="view-tabs" role="group" aria-label="Rotación de la vista">
                <button type="button" aria-label="Girar a la izquierda" className="rotate-button" onClick={() => setYaw((v) => v - Math.PI / 8)}>
                  ⟲
                </button>
                <button type="button" onClick={() => setYaw(DEFAULT_YAW)}>
                  Isométrica
                </button>
                <button type="button" aria-label="Girar a la derecha" className="rotate-button" onClick={() => setYaw((v) => v + Math.PI / 8)}>
                  ⟳
                </button>
              </div>
            )}
          </div>

          <canvas
            ref={canvasRef}
            className={`load-canvas ${mode === "iso" ? "load-canvas-rotate" : ""}`}
            role="img"
            aria-label={`${viewName}: ${shownBoxes} de ${plan.boxCount} cajas, ${shownLevels} de ${plan.levels} niveles`}
            onPointerDown={(event) => {
              if (mode !== "iso") return;
              drag.current = { x: event.clientX, yaw };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (drag.current) setYaw(drag.current.yaw + (event.clientX - drag.current.x) * 0.01);
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          />

          <label className="layer-control">
            <span>Niveles visibles</span>
            <input
              type="range"
              min={plan.levels > 0 ? 1 : 0}
              max={plan.levels}
              value={shownLevels}
              disabled={plan.levels < 2}
              onChange={(event) => {
                const next = Number(event.target.value);
                setLevelChoice(next >= plan.levels ? null : next);
              }}
            />
            <output className="tabular-nums">
              {shownLevels} / {plan.levels}, {integer.format(shownBoxes)} cajas
            </output>
          </label>

          {mode === "iso" && plan.boxCount > MAX_DETAILED_BOXES && (
            <p className="readout-note">
              Con más de {integer.format(MAX_DETAILED_BOXES)} cajas, la vista 3D dibuja cada nivel como un bloque.
            </p>
          )}

          {plan.levels > 1 && (
            <ul className="level-legend" aria-label="Color por nivel">
              {Array.from({ length: Math.min(plan.levels, LEVEL_COLORS.length) }, (_, level) => (
                <li key={level}>
                  <i style={{ background: LEVEL_COLORS[level] }} />
                  {levelsWithColor(level, plan.levels)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="viewer-readout tabular-nums">
          <div className="readout-block">
            <h3>Ocupación</h3>
            <Meter label="Volumen utilizado" pct={volumePct} tone="fill-load" />
            <Meter
              label="Payload utilizado"
              pct={payloadPct}
              tone="fill-ink"
              marker={Math.max(0, Math.min(99, ((ROAD_PAYLOAD_LIMIT_KG - container.tareKg) / container.payloadKg) * 100))}
            />
            <p className="readout-note">Marca naranja: carga máxima vial (24,5 t menos tara).</p>
          </div>

          <div className="readout-block">
            <h3>Unidad 1</h3>
            <dl className="readout-list">
              <div><dt>Cajas</dt><dd>{integer.format(plan.boxCount)}</dd></div>
              <div><dt>Por nivel (máx.)</dt><dd>{integer.format(plan.floor.length)}</dd></div>
              <div><dt>Libre a lo largo</dt><dd>{two.format(plan.free.lengthCm / 100)} m</dd></div>
              <div><dt>Libre a lo ancho</dt><dd>{two.format(plan.free.widthCm / 100)} m</dd></div>
              <div><dt>Libre en altura</dt><dd>{two.format(plan.free.heightCm / 100)} m</dd></div>
              <div><dt>Carga</dt><dd>{two.format(plan.weight.cargoKg / 1000)} t</dd></div>
              <div><dt>Bruto con tara</dt><dd>{two.format(plan.weight.grossKg / 1000)} t</dd></div>
            </dl>
          </div>

          <div className="readout-block">
            <h3>Distribución de peso</h3>
            <div className="balance-bar">
              <span style={{ flexGrow: plan.weight.frontPct || 1 }} />
              <span style={{ flexGrow: plan.weight.rearPct || 1 }} />
            </div>
            <div className="meter-head">
              <span>Frente {one.format(plan.weight.frontPct)}%</span>
              <span>Puerta {one.format(plan.weight.rearPct)}%</span>
            </div>
            <p className="readout-note">
              Lados: {one.format(plan.weight.leftPct)}% / {one.format(plan.weight.rightPct)}%
            </p>
            {plan.boxCount > 0 && (
              <p className={`inline-notice ${plan.weight.unbalanced ? "notice-alert" : "notice-load"}`}>
                {plan.weight.unbalanced
                  ? `Desbalanceada: más del ${HALF_LENGTH_SHARE_LIMIT_PCT}% en media longitud. Redistribuye antes de cargar.`
                  : `Balance longitudinal dentro de la referencia ${HALF_LENGTH_SHARE_LIMIT_PCT}/${100 - HALF_LENGTH_SHARE_LIMIT_PCT}.`}
              </p>
            )}
            {!stowage.fitPossible ? (
              <p className="inline-notice notice-alert">
                La caja excede las dimensiones interiores. Reduce la caja o elige otro contenedor.
              </p>
            ) : stowage.maxBoxesPerContainer === 0 ? (
              <p className="inline-notice notice-alert">
                Una sola caja supera el payload o, con la tara, las 24,5 t viales. Reduce el peso por caja.
              </p>
            ) : (
              <p className="readout-note">{LIMIT_TEXT[plan.limit]}.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
