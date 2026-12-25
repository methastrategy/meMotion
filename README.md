<p align="center">
  <img src="./.github/assets/banner.webp" alt="meMotion Studio Banner" width="100%" />
</p>
<div align="center">
  <img src="./.github/assets/icon.png" alt="meAnima Studio Icon" width="84" height="84" />
  <h1>meAnima Studio</h1>
  <p><strong>Dual-Mode 3D Cel-Shaded Actor, Thai Voiceover &amp; Cutscene Studio</strong></p>
  <p>สตูดิโอตัวละคร 3D สไตล์เซลเชด, คัตซีน 9:16 / 16:9 และท่อพากย์ไทยเชื่อมกับ <code>/megen</code></p>
  <p>
    [![Status](https://img.shields.io/badge/Status-v2.0.0%20Live-10b981?style=for-the-badge)](https://meanima.vercel.app/)
    <a href="https://meanima.vercel.app/"><img src="https://img.shields.io/badge/Standalone-meanima.vercel.app-6366f1?style=for-the-badge&logo=vercel&logoColor=white" alt="meAnima Standalone" /></a>
    <a href="https://meapps.vercel.app/memotion/"><img src="https://img.shields.io/badge/meApps%20Portal-Open%20App-0ea5e9?style=for-the-badge&logo=vercel&logoColor=white" alt="meApps Portal" /></a>
    <a href="https://github.com/methastrategy/meApps"><img src="https://img.shields.io/badge/Portal-methastrategy%2FmeApps-0f172a?style=for-the-badge&logo=github" alt="Portal" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-eab308?style=for-the-badge" alt="MIT License" /></a>
  </p>
</div>

> [!NOTE]
> **Dual-Mode Architecture:** Runs 100% client-side in the browser at [`meanima.vercel.app`](https://meanima.vercel.app/) and [`meapps.vercel.app/memotion/`](https://meapps.vercel.app/memotion/) (interactive R15 cel-shaded demo, TikTok `9:16` Safe-Zone, `project.json` import/export, 3-step `/megen` Prompt Builder). Connect the optional local loopback bridge (`studio_server.py` on `127.0.0.1:4173`) to unlock SSE hot-reload, locked camera persistence, Thai TTS (`edge-tts` / `gemini-api` / WAV), and deterministic MP4 rendering.

---

## 📌 Overview

Procedural Three.js R15 cel-shaded Actor Studio & audio-first Cutscene workbench built on `@mecraft/studio-shell` and `@mecraft/ui-tokens`, packaged for both Web and Tauri v2 desktop.

สตูดิโอ 3-Pane สำหรับกำกับตัวละคร R15 Cel-Shaded, ซับไตเติ้ลไทยในกรอบ Safe-Zone และส่งต่อให้ `/megen` เรนเดอร์ MP4 แบบเฟรมต่อเฟรม

### ✨ Capabilities

| English | ภาษาไทย |
| :--- | :--- |
| R15 Cel-Shaded Actor Rig (Toon + Ink Outlines + Contact Shadow) | ตัวละคร 3D R15 เซลเชด ขอบหมึกดำ พร้อมเงาใต้เท้า |
| Multi-Shot Cutscene Stage (`9:16` TikTok Safe-Zone & `16:9`) | ฉากคัตซีนหลายช็อต พร้อมกรอบ Safe-Zone `9:16` / `16:9` |
| Shared `project.json` SSOT & `cameraLockedByUser` Persistence | บันทึกมุมกล้องลง `project.json` ไม่ถูก AI เขียนทับ |
| Audio-First Thai TTS & `24fps` Lip-Sync Envelopes (via `meGen` Bridge) | พากย์ไทย (`edge-tts` / `gemini-api` / WAV) ซิงก์ปากอัตโนมัติ |
| 3-Step `/megen` Prompt Builder & Clean Frame Clipboard Copy | ตัวสร้างพรอมต์ 3 ขั้นและแคปเฟรมส่ง AI ตรวจทันที |

- **Supported Formats:** `project.json` · `MP4` (via local `render_engine.py`) · `PNG` keyframe snapshots
- **Privacy Standard:** 100% In-Device RAM Execution — optional loopback-only `127.0.0.1:4173` bridge.
- **Source repository:** [meMotion](https://github.com/methastrategy/meMotion) (branded as **meAnima Studio**).

---

## 🛠️ Build & Development

This repository includes the shared workspace packages. Install dependencies from the repository root:

```bash
git clone https://github.com/methastrategy/meMotion.git
cd meMotion
npm install

# Run Web Dev Server
npm run dev

# Typecheck
npm run typecheck
```

---

## 📄 License

Licensed under the **[MIT License](LICENSE)** — Copyright (c) 2026 Metha / methastrategy.
