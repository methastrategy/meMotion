/**
 * 1-Command Local Studio Launcher (`npm run studio:live`).
 * Starts:
 *   1. Local megen-skill Python bridge (`studio_server.py` on http://127.0.0.1:4173)
 *   2. Vite dev server (`http://localhost:5187`) if not already listening
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRIDGE_PORT = 4173;
const VITE_PORT = 5187;
const STUDIO_SERVER =
  process.env.MEGEN_STUDIO_SERVER ||
  path.resolve(ROOT, '..', '..', 'meAi', 'megen-skill', 'scripts', 'studio_server.py');
const PROJECT_DIR = process.env.MEANIMA_PROJECT_DIR || path.join(ROOT, '.meanima-project');

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (open) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(400);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function run() {
  const children = [];
  const pythonCmd = process.env.PYTHON || 'python';

  if (!(await isPortOpen(BRIDGE_PORT, '127.0.0.1'))) {
    if (!fs.existsSync(STUDIO_SERVER)) {
      console.error(`[studio:live] Missing studio_server.py at ${STUDIO_SERVER}`);
      process.exit(1);
    }
    if (!fs.existsSync(path.join(PROJECT_DIR, 'project.json'))) {
      console.log(`[studio:live] Initializing demo project in ${PROJECT_DIR}...`);
      await new Promise((resolve, reject) => {
        const init = spawn(pythonCmd, [STUDIO_SERVER, '--init-demo', PROJECT_DIR], { stdio: 'inherit' });
        init.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`init-demo exited ${code}`))));
      });
    }
    console.log(`[studio:live] Starting megen-skill bridge on http://127.0.0.1:${BRIDGE_PORT}...`);
    const bridgeArgs = [STUDIO_SERVER, '--project-dir', PROJECT_DIR, '--port', String(BRIDGE_PORT)];
    const distDir = path.join(ROOT, 'dist');
    if (fs.existsSync(path.join(distDir, 'index.html'))) {
      bridgeArgs.push('--static-dir', distDir);
    }
    const bridge = spawn(pythonCmd, bridgeArgs, {
      stdio: 'inherit',
    });
    children.push(bridge);
  } else {
    console.log(`[studio:live] Reusing running bridge on http://127.0.0.1:${BRIDGE_PORT}`);
  }

  const viteListening = (await isPortOpen(VITE_PORT, '::1')) || (await isPortOpen(VITE_PORT, '127.0.0.1'));
  if (!viteListening) {
    console.log(`[studio:live] Starting Vite UI on http://localhost:${VITE_PORT}...`);
    const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
    const vite = fs.existsSync(viteBin)
      ? spawn(process.execPath, [viteBin], { cwd: ROOT, stdio: 'inherit' })
      : spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
    children.push(vite);
  } else {
    console.log(`[studio:live] Reusing running Vite dev server on http://localhost:${VITE_PORT}`);
  }

  const cleanup = () => {
    for (const c of children) {
      try {
        if (process.platform === 'win32' && c.pid) {
          spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
          c.kill();
        }
      } catch {
        // ignore
      }
    }
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  if (children.length === 0) {
    console.log('[studio:live] Both servers are already live. Open http://localhost:5187/');
  }
}

run().catch((err) => {
  console.error('[studio:live] Error:', err);
  process.exit(1);
});
