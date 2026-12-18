# VOXELINK — Riverside 3D QR Studio

Interactive browser-based 3D QR sculpture experience set in a serene **Song-Dynasty Ink-Wash Dawn (水墨晨雾)** riverside scene, built with Next.js (App Router), TypeScript, Tailwind CSS, Three.js, React Three Fiber, Zustand, Zod, `qrcode`, and `jsQR`.

## Features

- **Two Procedural Sculptural Themes (No Blocky Creatures):**
  - **Riverside Tea Pagoda (水榭茶亭):** Multi-tiered octagonal Chinese pavilion with curved upturned flying eaves (`飞檐`), vermilion timber columns, warm glowing paper lattice windows, hanging red silk lanterns, gilded bronze spire, and an interior tea setting.
  - **Ancient Plum Blossom Tree (梅花古树):** Procedural recursive curved dark-bark trunk & boughs crowned with ~800 instanced faceted plum blossoms and a quiet stone garden tea table.
- **Smooth 3D → Ink-on-Rice-Paper QR Reveal:**
  - Clicking **QR** smoothly glides the camera overhead and gracefully folds tall architectural eaves / canopy away to reveal a razor-sharp **Chinese Ink (`#161D22`) on Xuan Rice Paper (`#FAF7F0`)** QR courtyard (**> 14.5 : 1 contrast ratio**), verified live at multiple resolutions (`8×` and `16×`) via `jsQR`.
- **Song-Dynasty Ink-Wash Wuxia Riverside Atmosphere:**
  - Custom GLSL dawn mist sky dome, 3 layered Guilin/Huangshan karst ink-wash mountain ranges, gently rippling celadon-jade river shader, distant misty cliffside pagoda silhouette, cantilevered wooden riverside tea dock with rising tea steam wisps, swaying bamboo, and drifting plum petals.
- **Exports:** Binary `.GLB` (glTF 2.0 3D sculpture), verified high-res calibrated Scannable QR `.PNG` (`>= 1024px`), and `1280×960` 3D Scene `.PNG`.

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
