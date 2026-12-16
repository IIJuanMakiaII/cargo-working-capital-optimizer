---
name: CARGO / WORKING CAPITAL
description: A logistics-finance control room for ISO stowage and working-capital decisions.
colors:
  canvas: "#090d16"
  surface: "#0f172a"
  surface-raised: "#111d31"
  sidebar: "#0b1220"
  night-inset: "#0b1d2b"
  deep-panel: "#0c1422"
  navy-panel: "#0e1828"
  cyan-panel: "#082f49"
  cyan-load: "#0e7490"
  cyan-load-alt: "#155e75"
  cyan-edge: "#164e63"
  slate-grid: "#142238"
  border: "#1e293b"
  field-border: "#263449"
  border-strong: "#334155"
  diagram-edge: "#52647d"
  text-quiet: "#64748b"
  text: "#e2e8f0"
  text-strong: "#f1f5f9"
  text-bright: "#f8fafc"
  muted: "#94a3b8"
  cyan: "#22d3ee"
  cyan-bright: "#67e8f9"
  cyan-pale: "#a5f3fc"
  cyan-action: "#06b6d4"
  blue-panel: "#10233a"
  green: "#34d399"
  green-text: "#6ee7b7"
  amber: "#fbbf24"
  amber-bright: "#fcd34d"
  amber-pale: "#fde68a"
  amber-panel: "#241a0c"
  amber-deep: "#422006"
  amber-border: "#854d0e"
  violet: "#a78bfa"
  warning: "#fb7185"
  warning-soft: "#fda4af"
  warning-pale: "#fecdd3"
  warning-deep: "#4c0519"
  warning-border: "#9f1239"
rounded:
  hairline: "2px"
  chip: "3px"
  field: "4px"
  compact: "5px"
  panel: "6px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
typography:
  display:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "clamp(18px, 1.6vw, 22px)"
    fontWeight: 700
  body:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "13px"
    lineHeight: 1.5
  title:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 700
  headline:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 700
  metric:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 700
  stacked-metric:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 700
  label:
    fontFamily: "SFMono-Regular, Consolas, Liberation Mono, monospace"
    fontSize: "12px"
    letterSpacing: "0.06em"
components:
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "{spacing.md}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.field}"
    height: "36px"
---

# Design System: CARGO / WORKING CAPITAL

## Overview

**Creative North Star: "The Logistics Control Ledger"**

The interface treats container planning and working capital as one operating decision. Its dark instrument-panel surfaces keep high-density shipment data legible, while cyan geometry describes physical stowage and distinct amber, violet, and rose signals separate payload, cost, and risk.

The visual language is intentionally institutional and operational: square-edged fields, restrained borders, tabular figures, and concise labels keep attention on changing assumptions and the consequences they produce.

**Key Characteristics:**
- High-contrast, near-black logistics workspace
- Cargo geometry and financial metrics share one visual hierarchy
- Tabular figures and technical labels support fast comparison
- Restriction states use color plus explicit text

## Colors

Near-black and slate establish the working surface; cyan marks cargo and active data, while warm and cool signals distinguish restrictions and comparison lines.

### Primary
- **Cargo Cyan** (#22d3ee): Load geometry, active metric accents, and focus states.
- **Payload Amber** (#fbbf24): Weight utilization and road-limit context.
- **Signal Green** (#34d399): Positive status and savings.

### Secondary
- **Comparison Violet** (#a78bfa): FCL cost curve, distinct from LCL cyan.
- **Restriction Rose** (#fb7185): Road-limit marker and warning state.
- **Cyan Load Ramp** (#0e7490, #155e75): Alternating box fills in the loading schematic.
- **Cyan Focus** (#67e8f9, #a5f3fc): Diagram edges, keyboard focus, and cyan diagnostic copy.
- **Amber Tints** (#fcd34d, #fde68a): Warning text and weight-state badges.
- **Rose Tints** (#fda4af, #fecdd3): Warning labels and threshold annotations.

### Neutral
- **Night Canvas** (#090d16): Main page background.
- **Slate Surface** (#0f172a): Panels, KPI surfaces, and chart tooltip.
- **Raised Slate** (#111d31): Controls and nested metric surfaces.
- **Sidebar Night** (#0b1220, #0b1d2b, #0c1422, #0e1828): Parameter rail and inset surfaces.
- **Deep Cyan Surface** (#082f49, #164e63): Cyan diagnostic chip and brand mark.
- **Diagram Grid** (#142238): SVG grid lines.
- **Fine Border** (#1e293b): Panel outlines and section dividers.
- **Control Border** (#263449, #334155, #52647d): Input, chip, and container edges.
- **Primary Text** (#e2e8f0): Main interface copy and values.
- **Bright Text** (#f1f5f9, #f8fafc, #cbd5e1): Headings and primary data.
- **Cool Supporting Text** (#cbd5e1): Secondary copy on dark surfaces.
- **Secondary Text** (#94a3b8): Supporting descriptions and chart labels.
- **Quiet Text** (#64748b): Nonessential annotations and scale endpoints.
- **Risk Surfaces** (#10233a, #241a0c, #422006, #4c0519): Tinted selection, payload, and road-warning states.
- **State Borders** (#854d0e, #9f1239): Weight and road-warning boundaries.
- **Action Cyan** (#06b6d4): Toggle accent.

### Named Rules
**The Constraint-First Rule.** A restriction is named in text as well as color; color never carries the diagnosis alone.

## Typography

**Display Font:** Avenir Next (with Avenir, Segoe UI, and sans-serif fallbacks)
**Body Font:** Avenir Next (with Avenir, Segoe UI, and sans-serif fallbacks)
**Label/Mono Font:** SFMono-Regular (with Consolas and Liberation Mono fallbacks)

**Character:** Avenir Next keeps operational copy open and readable. The system monospace is reserved for measurements, uppercase technical labels, and tabular data rather than used as a general costume.

### Hierarchy
- **Display** (700, clamp(18px, 1.6vw, 22px)): Dashboard title.
- **Headline** (700, 15px): Panel titles and sidebar sections.
- **Title** (700, 14px): Methodology headings and compact controls.
- **Metric** (700, 17px): Container weight and key readouts.
- **Body** (400, 13px, 1.5): Explanations, inputs, and supporting copy; keep prose near 65–75ch where practical.
- **Label** (400–600, 12px, 0.06em): Technical labels, chart axes, and compact context.

### Named Rules
**The Numeric Readout Rule.** Use tabular numerals for every figure; keep interface text at 12px or larger.

## Layout

Desktop uses a fixed-width parameter rail beside a fluid analysis workspace. The main canvas begins with five decision KPIs, followed by the ISO loading diagram, modal cost curve, sensitivity table, and methodology. KPI columns reduce from five to three, then two as the available workspace narrows. At 900px the parameter rail moves above the analysis; compact screens stack panels and retain horizontally scrollable sensitivity data.

## Elevation & Depth

Depth comes from tonal layering and 1px borders rather than elevated cards. The only soft shadow is offset beneath the interactive chart tooltip, where it separates transient data from the plotted surface.

### Shadow Vocabulary
- **Tooltip** (`0 8px 18px rgb(2 6 23 / 35%)`): Temporary hover data over the cost chart.

### Named Rules
**The Flat Instrument Rule.** Resting panels remain flat; borders and surface tone define their boundaries.

## Shapes

Panels use a 6px radius, while inputs and chips use 4px. Borders remain thin and cool-toned. Container drawings use precise rectangular cells to echo a loading plan rather than a decorative illustration.

## Components

Controls and data surfaces share the same dark slate material and restrained edge treatment.

### Chips
- **Style:** Compact text with a dark tinted background, 1px border, and 4px corners.
- **State:** Diagnosis chips use distinct cyan, amber, or rose tones and always include the diagnosis in text.

### Cards / Containers
- **Corner Style:** 6px.
- **Background:** Slate Surface (#0f172a).
- **Shadow Strategy:** Flat at rest; the chart tooltip is the only elevated transient surface.
- **Border:** 1px Fine Border (#1e293b).
- **Internal Padding:** 14–17px.

### Inputs / Fields
- **Style:** 36px control height, 1px border, Slate Surface background, 4px radius.
- **Focus:** Cyan border and a 1px focus ring with visible offset for keyboard users.
- **Error / Disabled:** Invalid fit and road constraints use text diagnostics; no silent invalid-state fallback.

### Navigation
- **Style:** Persistent parameter rail on wide layouts; it moves above the workspace on compact layouts.

### ISO Load Viewer
A Canvas viewer with three views: isometric 3D (rotatable by drag or buttons), top plan and side elevation, with dimension lines in monospace and a slider for visible stack levels. Levels cycle through a cool ramp (#0e7490, #2b5c9e, #0f766e, #4a5fb8); amber marks free space, green or rose marks the center of gravity. Beside it: volume and payload meters with the road-limit marker, free space per axis, and the front/door and side weight split.

## Do's and Don'ts

### Do:
- **Do** keep the user-specified #090d16 canvas, #0f172a panels, and #1e293b borders.
- **Do** show numbers with tabular figures and give technical labels at least 12px.
- **Do** label physical and road constraints explicitly.
- **Do** preserve a visible keyboard focus state.

### Don't:
- **Don't** place decorative icons in KPI panels.
- **Don't** rely on color alone to communicate an active restriction.
- **Don't** imply that an estimated quote, shipment scenario, or margin is independently verified.
