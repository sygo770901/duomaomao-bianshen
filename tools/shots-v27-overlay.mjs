import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';
const URL = process.env.URL || 'http://localhost:8765/';
const SH = process.env.SHOTS || '/workspace/prop-hunt/shots/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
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
const OV = [[0, 34, 2.2], [0, 0, 2.1]];

const data = {};
for (const floor of [1, 2]) {
  const info = await p.evaluate(({ OV, floor }) => {
    const y = floor === 2 ? __ph.HOUSE2_STORY : 0;
    __ph.teleport(0, 2, y);
    __ph.setDebugCam(OV);
    const b = __ph.house2Bounds(floor);
    const yPlane = floor === 2 ? __ph.HOUSE2_STORY : 0;
    const pts = [
      __ph.screenOfPoint(b.x1, yPlane, b.z1),
      __ph.screenOfPoint(b.x2, yPlane, b.z1),
      __ph.screenOfPoint(b.x2, yPlane, b.z2),
      __ph.screenOfPoint(b.x1, yPlane, b.z2),
    ];
    return { b, pts, size: [innerWidth, innerHeight] };
  }, { OV, floor });
  await p.waitForTimeout(400);
  // re-query corners after a frame (camera + vis settled)
  const info2 = await p.evaluate(({ floor }) => {
    const b = __ph.house2Bounds(floor);
    const yPlane = floor === 2 ? __ph.HOUSE2_STORY : 0;
    const pts = [
      __ph.screenOfPoint(b.x1, yPlane, b.z1),
      __ph.screenOfPoint(b.x2, yPlane, b.z1),
      __ph.screenOfPoint(b.x2, yPlane, b.z2),
      __ph.screenOfPoint(b.x1, yPlane, b.z2),
    ];
    return { b, pts };
  }, { floor });
  await p.screenshot({ path: SH + `v27-overview-${floor}f.png`, animations: 'disabled' });
  data[floor] = info2;
  console.log('floor', floor, JSON.stringify(info2));
}
writeFileSync('/tmp/v27-corners.json', JSON.stringify(data, null, 2));
await b.close();
