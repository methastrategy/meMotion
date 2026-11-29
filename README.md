<p align="center">
  <img src="./.github/assets/banner.webp" alt="meMotion Studio Banner" width="100%" />
</p>
<div align="center">
  <img src="./.github/assets/icon.png" alt="meMotion Studio Icon" width="84" height="84" />
  <h1>meMotion Studio</h1>
  <p><strong>Keyframe Motion Graphics, Kinetic Typography & Particle VFX</strong></p>
  <p>แอนิเมชันกราฟิกเคลื่อนไหว Keyframe, ตัวอักษร Kinetic และเอฟเฟกต์อนุภาค</p>
  <p>
    [![Status](https://img.shields.io/badge/Status-Preview%20Shell%20v1.0.0-f59e0b?style=for-the-badge)](https://mecrafts.vercel.app/memotion/)
    <a href="https://mecrafts.vercel.app/memotion/"><img src="https://img.shields.io/badge/Web%20Studio-Open%20App-6366f1?style=for-the-badge&logo=vercel&logoColor=white" alt="Web Studio" /></a>
    <a href="https://github.com/methastrategy/meCraft"><img src="https://img.shields.io/badge/Monorepo-methastrategy%2FmeCraft-0f172a?style=for-the-badge&logo=github" alt="Monorepo" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-eab308?style=for-the-badge" alt="MIT License" /></a>
  </p>
</div>

> [!NOTE]
> **Preview Shell:** Currently a UI/UX workbench built on `@mecraft/studio-shell` and `@mecraft/ui-tokens`. Standalone Windows installers are not yet published for this preview studio.

---

## 📌 Overview

Timeline-based layer motion, kinetic typography, particle presets, and vector path animation.

โมชัน Layer บน Timeline, ตัวอักษรเคลื่อนไหว, Preset อนุภาค และแอนิเมชันเส้นพาธเวกเตอร์

### ✨ Capabilities

| English | ภาษาไทย |
| :--- | :--- |
| Timeline-Based Layer Keyframe Motion | แอนิเมชันเลเยอร์บนไทม์ไลน์ด้วย Keyframe |
| Kinetic Typography & Text Motion Presets | ตัวอักษรเคลื่อนไหว Kinetic Typography สำเร็จรูป |
| Physics-Driven 2D Particle System | เอฟเฟกต์อนุภาค Particle จำลองฟิสิกส์ |
| Vector Path Morphing & Easing Graph Editor | ดัดรูปทรงเวกเตอร์ Morphing พร้อมกราฟ Easing |
| Alpha Channel Transparent Video Export | ส่งออกวิดีโอพื้นหลังโปร่งใส Alpha Channel |

- **Supported Formats:** `MP4` · `WEBM` · `LOTTIE` · `JSON` · `GIF` · `APNG`
- **Privacy Standard:** 100% In-Device RAM Execution — zero cloud uploads, zero telemetry.
- **Repository Mirror:** [`methastrategy/meMotion`](https://github.com/methastrategy/meMotion) (synced from [`methastrategy/meCraft`](https://github.com/methastrategy/meCraft/tree/main/apps/memotion))

---

## 🛠️ Build & Development

This studio shares workspace packages (`@mecraft/core-bridge`, `@mecraft/ui-tokens`, `@mecraft/studio-shell`) from the main **meCraft** monorepo. To install dependencies and run locally, clone the monorepo:

```bash
git clone https://github.com/methastrategy/meCraft.git
cd meCraft
npm install

# Run Web Dev Server
npm run dev --workspace=@mecraft/memotion

# Typecheck
npm run typecheck --workspace=@mecraft/memotion
```

---

## 📄 License

Licensed under the **[MIT License](LICENSE)** — Copyright (c) 2026 Metha / methastrategy.
