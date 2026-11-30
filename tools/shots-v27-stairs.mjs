// 用 debugCam 拍玩家視角樓梯（不開局時沒有角色，update 不會把鏡頭放到 local 上）。
import { chromium } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:8765/';
const SH = process.env.SHOTS || '/workspace/prop-hunt/shots/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', e => console.log('[err]', e.message));
await p.goto(URL + '?net=local&lowgfx=1', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__ph?.ready, null, { timeout: 90000 });
await p.evaluate(() => {
  document.getElementById('home')?.classList.add('hidden');
  document.getElementById('lobby')?.classList.add('hidden');
  document.getElementById('hud')?.classList.add('hidden');
  if (__ph.scene) __ph.scene.fog = null;
  __ph.setMapLocal('house2');
});
await p.waitForTimeout(400);

async function shot(name, fn) {
  await p.evaluate(fn);
  await p.waitForTimeout(350);
  await p.screenshot({ path: SH + name, animations: 'disabled' });
  console.log('wrote', name);
}

await shot('v27-stairs-player.png', () => {
  const path = __ph.stairPath();
  const a = path[Math.floor(path.length * 0.10)];
  const b = path[Math.floor(path.length * 0.36)];
  __ph.teleport(a[0], a[2], a[1]);
  __ph.setDebugCam([[a[0], a[1] + 1.22, a[2] + 0.38], [b[0], b[1] + 0.55, b[2] - 0.08]]);
});

await shot('v27-stairs-closeup.png', () => {
  const path = __ph.stairPath();
  const a = path[Math.floor(path.length * 0.18)];
  const b = path[Math.floor(path.length * 0.30)];
  __ph.teleport(a[0], a[2], a[1]);
  __ph.setDebugCam([[a[0] + 0.05, a[1] + 0.95, a[2] + 0.42], [b[0], b[1] + 0.35, b[2] - 0.02]]);
});

await shot('v27-stairs-side.png', () => {
  const w = __ph.WELL;
  const midX = (w.x1 + w.x2) / 2, midZ = (w.z1 + w.z2) / 2;
  __ph.teleport(midX, midZ, 1.2);
  __ph.setDebugCam([[midX + 2.6, 1.7, midZ + 2.2], [midX - 0.2, 1.15, midZ - 0.15]]);
});

await shot('v27-2f-well.png', () => {
  const w = __ph.WELL;
  const midX = (w.x1 + w.x2) / 2, midZ = (w.z1 + w.z2) / 2;
  __ph.teleport(midX, w.z2 + 1.7, __ph.HOUSE2_STORY);
  __ph.setDebugCam([[midX + 0.2, __ph.HOUSE2_STORY + 1.35, w.z2 + 2.0], [midX, __ph.HOUSE2_STORY + 0.35, midZ]]);
});


await p.setViewportSize({ width: 1400, height: 900 });
await p.waitForTimeout(250);
await p.evaluate(() => {
  __ph.teleport(0, 2, __ph.HOUSE2_STORY);
  __ph.setDebugCam([[0, 34, 2.2], [0, 0, 2.1]]);
});
await p.waitForTimeout(400);
await p.screenshot({ path: SH + 'v27-overview-2f.png', animations: 'disabled' });
console.log('wrote overview-2f');
await b.close();

