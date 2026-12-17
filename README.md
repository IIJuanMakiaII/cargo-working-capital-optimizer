# Optimizador de Cubicaje ISO 668 y Capital de Trabajo en Tránsito

[![Demo en vivo](https://img.shields.io/badge/Demo_en_vivo-Vercel-0369A1?style=for-the-badge&logo=vercel&logoColor=white)](https://cargo-working-capital-optimizer.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-App_Router-0F172A?style=for-the-badge&logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-0369A1?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Editorial_Light-475569?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

> **Herramienta web interactiva de planificación logística y financiera** para operaciones de comercio exterior colombiano (exportación e importación). Integra cubicaje bajo estándar **ISO 668**, control de peso vial **Invías Colombia**, visor técnico **3D/2D** en tiempo real y modelado del capital de trabajo inmovilizado durante el tránsito marítimo.

---

## Características principales

- **Motor de cubicaje ISO 668 (`20GP`, `40GP`, `40HC`):** Calcula cajas por nivel, número de capas, aprovechamiento volumétrico (`m³`), utilización de *payload* y combinación de orientaciones en planta.
- **Control normativo vial por unidad (Colombia):** Evalúa el peso bruto de cada contenedor individual (**carga + tara**) frente al límite de **24,5 t** para tractocamión, ajustando la distribución y alertando estados (`Cumple`, `Recorta la unidad`, `Excede`, `Sin carga`).
- **Visor técnico interactivo 3D / 2D (HTML5 Canvas):**
  - **Vista 3D isométrica:** Rotación libre, estructura semitransparente con indicación de **Frente vs. Puerta**, diferenciación visual por nivel y sombras de contacto.
  - **Vistas técnicas 2D:** **Planta (Vista Superior)** y **Alzado (Vista Lateral)** con retícula tipo plano CAD, cotas en metros y control deslizante (*slider*) de niveles.
- **Distribución de peso y espacio libre:** Monitorea el balance frente/puerta y lateral, además de las holguras remanentes en largo, ancho y alto.
- **Análisis de capital de trabajo y LCL vs. FCL:** Cuantifica el valor de la mercancía inmovilizada en tránsito según los días de navegación y estima el punto de equilibrio frente a carga consolidada (LCL).

---

## Contenedores modelados

| Código ISO | Tipo | Largo interior | Ancho interior | Alto interior | Control vial Colombia |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **`20GP`** | 20' Standard | `5,90 m` | `2,35 m` | `2,39 m` | Límite `24,5 t` (carga + tara) |
| **`40GP`** | 40' Standard | `12,03 m` | `2,35 m` | `2,39 m` | Límite `24,5 t` (carga + tara) |
| **`40HC`** | 40' High Cube | `12,03 m` | `2,35 m` | `2,69 m` | Límite `24,5 t` (carga + tara) |

---

## Arquitectura del proyecto

```text
src/
├── app/                   # Rutas Next.js, layout y estilos editoriales (Archivo + IBM Plex Mono)
├── components/            # Visor 3D/2D Canvas, controles en pestañas y tarjetas de telemetría
└── lib/
    ├── stowage.ts         # Lógica de cubicaje ISO 668, orientaciones, capas y regla vial
    └── workingCapital.ts  # Cálculo de capital inmovilizado, días en tránsito y punto de equilibrio LCL/FCL

```
   
---

## Autor

**Juan Sebastián Otero Cerchar** — Estudiante de Negocios Internacionales y Economía (Universidad del Magdalena)  
[Portafolio](https://iijuanmakiaii.github.io/portfolio/) · [LinkedIn](https://www.linkedin.com/in/juan-s-otero-c/) · [GitHub](https://github.com/IIJuanMakiaII)




