---
name: CARGO / WORKING CAPITAL
description: A port-engineering drawing for ISO stowage and working-capital decisions.
colors:
  paper: "#F4F6F8"
  panel: "#FFFFFF"
  rule: "#D8DEE6"
  control: "#7B8798"
  ink: "#0F172A"
  ink-secondary: "#475569"
  marine: "#0369A1"
  marine-tint: "#E6F1F8"
  cargo-orange: "#EA580C"
  cargo-orange-text: "#9A3412"
  cargo-tint: "#FFF3EA"
  saving-green: "#15803D"
  level-1: "#2B7FB8"
  level-2: "#8CC0E0"
  level-3: "#1F5F8B"
  level-4: "#5BA3CF"
rounded:
  control: "2px"
  panel: "0px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
typography:
  display:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(32px, 9cqw, 50px)"
    fontWeight: 700
    fontStretch: "112%"
  headline:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 700
  body:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    lineHeight: 1.5
  data:
    fontFamily: "IBM Plex Mono, Consolas, monospace"
    fontSize: "12px"
---

# Design System: CARGO / WORKING CAPITAL

## Overview

**Creative North Star: "The Stowage Drawing"**

The interface reads like a marine engineering drawing on a port operations desk: light paper, white sheets divided by hard rules, ink figures, and one large stowage plan. References are Flexport's operational clarity, CAD stowage plans, and a light editorial portfolio style.

## Colors

- **Paper** (#F4F6F8) is the page; **Panel** (#FFFFFF) holds content; **Rule** (#D8DEE6, 1px) separates.
- **Ink** (#0F172A) for figures and titles; **Secondary** (#475569) for supporting text. Both pass AA on paper and panel.
- **Marine** (#0369A1): structure, occupancy, focus, loaded dimensions.
- **Cargo Orange** (#EA580C): road alerts and clearances, as fills and rules. Orange text uses #9A3412, because #EA580C on white does not reach 4.5:1.
- **Saving Green** (#15803D): savings and compliant status.
- **Control** (#7B8798): input and button borders (3:1 against white).

**The Text-With-Color Rule.** Every status is written out; color never carries it alone.

## Typography

**Archivo** (width 112% for titles and hero figures) for headings, KPIs, and prose. **IBM Plex Mono** for dimensions, ISO 668 codes, telemetry, inputs, and tables. Figures use tabular numerals. No text under 12px.

## Layout

One operations header holds the product name, shipment case selector, `20GP / 40GP / 40HC` pills, and the per-unit road status. Below it an asymmetric 65/35 grid: the stowage plan on the left as protagonist, a control panel on the right. The panel leads with two large figures (containers, capital in transit), lists secondary metrics as ruled rows, then splits inputs into `1. Carga y Caja` and `2. Tarifas y Capital`. Cost curve, sensitivity, and methodology run full width underneath. Under 1100px everything is one column.

## Elevation & Depth

Interface surfaces are flat: no drop shadows, no decorative gradients. Depth belongs only to the drawing: three face tones per box, dark edges, and hard-edged contact shadows under container and cargo. The blueprint grid (24px minor, 120px major) is drawn with CSS line gradients.

## Components

- **Controls:** 36px fields, 2px radius; selected pills are ink with white text.
- **Road status:** left rule green when compliant, orange when the limit reduces boxes per unit or cannot be met.
- **ISO Load Viewer:** Canvas with rotatable isometric 3D, top plan, and side elevation; level slider; monospace dimension lines. The door end has two leaves and locking bars and is labelled PUERTA; the corrugated end wall is labelled FRENTE. Orange dimensions mark free space; the center-of-gravity line is green or orange.

## Road limit rule

The 24.5 t reference applies to each container: cargo weight in one unit plus tare. Boxes per unit are capped to respect it.

## Do's and Don'ts

- **Do** keep rules crisp and panels square.
- **Do** show units on every measurement.
- **Don't** return to a dark theme, symmetric KPI card rows, or one long parameter rail.
- **Don't** imply that an estimate, scenario, or road reference is independently verified.
