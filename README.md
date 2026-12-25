<p align="center">
  <img src="./.github/assets/banner.webp" alt="meAnima Studio Banner" width="100%" />
</p>
<div align="center">
  <img src="./.github/assets/icon.png" alt="meAnima Studio Icon" width="84" height="84" />
  <h1>meAnima Studio</h1>
  <p><strong>Hybrid 3D Cel-Shaded Short-Drama &amp; Thai Voiceover Studio</strong></p>
  <p>สตูดิโอสร้างละครสั้นและคลิปแอนิเมชัน 3D แนวตั้ง <code>9:16</code> / แนวนอน <code>16:9</code> พร้อมเสียงพากย์ไทย ซับไตเติ้ล และเพลง/SFX ไร้ลิขสิทธิ์</p>
  <p>
    <a href="https://meanima.vercel.app/"><img src="https://img.shields.io/badge/Live-meanima.vercel.app-e5a23e?style=for-the-badge" alt="meAnima Live" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-eab308?style=for-the-badge" alt="MIT License" /></a>
  </p>
</div>

> [!NOTE]
> **Dual-Mode Export:** Use directly in the browser at [`meanima.vercel.app`](https://meanima.vercel.app/) with built-in **Browser Video Recorder**, Cover PNG export, and Publish Kit. Connect the optional local **[`megen-skill`](https://github.com/methastrategy/megen-skill) bridge** (`127.0.0.1:4173`) to unlock multi-voice Thai `edge-tts`, `gemini-api` / custom `.wav/.mp3` upload, procedural copyright-safe SFX/BGM mixing (`-14 LUFS`), and **Full HD `1080x1920` MP4** rendering.

---

## ✨ Key Features

- **4-Step Guided Thai Creator Flow:** `1. เรื่อง & บท` → `2. ตัวละคร & ฉาก` → `3. กล้อง เสียง & ซับ` → `4. ส่งออก & โพสต์` (with optional `ขั้นสูง (Pro)` toggle)
- **Hybrid 3D + AI Cutaways:** 1–2 stylized R15 actors (`short` / `long` / `bob` hair, props: `phone` / `coffee` / `mic`), 4 procedural 3D sets (`bangkok-night-condo`, `bright-cafe`, `night-street`, `storyteller-studio`), plus per-shot AI cutaway images (`fullscreen` or aspect-preserving `backdrop`)
- **3 Ready-Made Thai Templates:** Horror/Twist (`สยองขวัญ/หักมุม`), Comedy (`ตลก/เสียดสี 2 คน`), and Storytelling (`เล่าเรื่อง/ความรู้`) + Episode Library (`localStorage`)
- **Copyright-Safe Audio Pipeline:** Multi-voice Thai TTS (`th-TH-NiwatNeural`, `th-TH-PremwadeeNeural` with transparent outage fallback notice, `gemini-api`, or custom `.wav`/`.mp3` upload) + procedural `numpy`/`scipy` BGM & SFX (`horror-drone`, `comedy-upbeat`, `mystery-lofi`, `door-knock`, `phone-buzz`, `sting-hit`, `heartbeat`, `whoosh`, `comedy-boing`)
- **Publish Kit:** Pre-publish retention checklist, `1080x1920` Cover PNG, 3 title ideas, and ready-to-copy Thai caption + hashtags
- **AI / MCP Ready:** Connect any MCP client (Claude Desktop, Cursor, Codex) to `meAnima` via `megen_skill_mcp.py` in [`methastrategy/megen-skill`](https://github.com/methastrategy/megen-skill)

---

## 🚀 Quick Start

### 1. Browser Only (Zero Setup)
Open **[https://meanima.vercel.app/](https://meanima.vercel.app/)** — pick a template, edit dialogue/characters/camera, and export via Browser Video Recorder + Cover PNG.

### 2. Full HD `1080x1920` Local Studio (Recommended for Creators)
First-time dependency setup (Windows PowerShell — installs `edge-tts`, `playwright`, `imageio-ffmpeg`, `numpy`, `scipy`, and Chromium):
```powershell
powershell -ExecutionPolicy Bypass -File "..\meAi\megen-skill\scripts\setup_megen_skill.ps1"
```

Run `meAnima Studio` + local `megen-skill` bridge in one command:
```bash
git clone https://github.com/methastrategy/meMotion.git
cd meMotion
npm install
npm run studio:live
```
Open `http://localhost:5187/` (or serve the built `dist/` directly via `studio_server.py --static-dir dist` for packaged desktop rendering without Vite).

### 3. Connect an AI Agent via MCP (`megen_skill_mcp.py`)
```json
{
  "mcpServers": {
    "megen-skill": {
      "command": "python",
      "args": ["<path-to-megen-skill>/scripts/megen_skill_mcp.py"],
      "env": { "MEGEN_BRIDGE_URL": "http://127.0.0.1:4173" }
    }
  }
}
```

---

## 🛠️ Verification & Development

```bash
npm run typecheck
npx vitest run src/ packages/studio-shell/tests/studio-shell.test.ts
npm run build
```

---

## 📄 License

Licensed under the **[MIT License](LICENSE)** — Copyright (c) 2026 Metha / methastrategy.
