# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Based on the supplied brief and not independently confirmed: logistics, foreign-trade, and finance teams at Colombian import/export businesses who need to estimate container loading and compare shipment choices.

## Product Purpose

Estimate ISO container stowage and compare LCL and FCL logistics costs alongside the working-capital cost of inventory in transit and through the cash-conversion cycle.

## Positioning

The requested differentiator is to combine physical stowage constraints, Colombia's 24.5 t road limit, and financing cost in one shipment comparison.

## Operating Context

Users adjust cargo, container, freight, transit, inventory, and WACC assumptions; compare the resulting load plan and costs; and use Colombia-focused import/export presets.

## Capabilities and Constraints

- The requested implementation is Next.js App Router, TypeScript, and Tailwind CSS.
- Container dimensions, tare, payload, and volume use the three supplied ISO container specifications.
- The road limit applies per container: the cargo weight inside one unit plus its tare must not exceed the supplied 24,500 kg reference (attributed to Invías, not independently verified). Boxes per unit are capped to respect it.
- LCL is priced using the greater of cubic meters and metric tonnes (W/M); financial calculations use a 360-day year.
- Preset values are supplied in the brief and have not been independently verified as real shipment records.
- Financial and physical outputs are estimates based on user-editable assumptions, not confirmed carrier quotes or regulatory advice.

## Brand Commitments

The product name is “CARGO / WORKING CAPITAL — Optimizador de Cubicaje ISO y Capital de Trabajo.” The visual direction is a light port-engineering drawing, specified in DESIGN.md.

## Evidence on Hand

Three user-supplied Colombia-focused shipment presets are specified in the request. No independently verified customer, carrier, shipment, or benchmark evidence was provided.

## Product Principles

- Make physical fit, payload, and road restrictions legible together.
- Show logistics charges and the cost of capital in transit and through CCC.
- Let users change assumptions and inspect the resulting comparison.
- Distinguish supplied estimates from independently verified operational data.
