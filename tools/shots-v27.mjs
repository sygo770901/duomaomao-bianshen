// v27 兩層樓透天截圖：各層俯視、樓梯特寫、2F、手機、小地圖。
import { chromium, devices } from 'playwright-core';
import { mkdirSync } from 'fs';
const URL = process.env.URL || 'http://localhost:8765/';
const NET = 'net=local&lowgfx=1';
const qs = q => '?' + [q, NET].filter(Boolean).join('&');
const SH = process.env.SHOTS || '/workspace/prop-hunt/shots/';
mkdirSync(SH, { recursive: true });
const allPages = []; const chains = new Map(); const latestState = new Map();
function relay(m) { for (const p of allPages) {
  if (m.type === 'data' && m.data?.t === 's') { const had = latestState.has(p); latestState.set(p, m); if (had) continue;
    const prev = chains.get(p) || Promise.resolve(); chains.set(p, prev.then(() => { const mm = latestState.get(p); latestState.delete(p); return p.evaluate(m => window.__localnetIn && window.__localnetIn(m), mm); }).catch(() => { })); continue; }
  const prev = chains.get(p) || Promise.resolve(); chains.set(p, prev.then(() => p.evaluate(m => window.__localnetIn && window.__localnetIn(m), m)).catch(() => { })); } }
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const mk = async (name, opts) => { const ctx = await b.newContext(opts); await ctx.exposeBinding('__relay', (src, m) => relay(m)); const p = await ctx.newPage(); allPages.push(p); p._n = name; return p; };
const A = await mk('A', { viewport: { width: 1400, height: 900 } });
const C = await mk('C', { ...devices['iPhone 12'], defaultBrowserType: undefined, viewport: { width: 390, height: 844 } });
const waitFor = (p, fn, arg, t = 20000) => p.waitForFunction(fn, arg, { timeout: t });
const allWait = (fn, arg, t = 8000) => Promise.all([A, C].map(p => waitFor(p, fn, arg, t)));

const hideUi = async (p, hide) => p.evaluate(h => {
  for (const id of ['hud', 'chatFeed', 'minimap', 'joy', 'lookPad', 'hintBar']) {
    const e = document.getElementById(id); if (e) e.classList.toggle('hidden', h);
  }
  const wrap = document.getElementById('minimapWrap') || document.querySelector('.minimapWrap');
  if (wrap) wrap.style.display = h ? 'none' : '';
}, hide);

await A.goto(URL + qs('hide=40&seekerhost=1')); await waitFor(A, () => __ph.ready, null, 90000);
await A.fill('#nameIn', '房主A'); await A.click('#createBtn'); await A.waitForSelector('#lobby:not(.hidden)', { timeout: 20000 });
const code = (await A.textContent('#roomCode')).trim();
await C.goto(URL + qs('room=' + code)); await waitFor(C, () => __ph.ready, null, 90000);
await C.fill('#nameIn', '手機C'); await C.tap('#joinBtn');
await allWait(() => __ph.state?.players?.length === 2, null, 20000);
await A.click('#mapPick .mapBtn[data-map="house2"]');
await allWait(() => __ph.curMap === 'house2', null, 15000);
await A.screenshot({ path: SH + 'v27-lobby-maps.png', animations: 'disabled' });
await A.click('#startBtn'); await allWait(() => __ph.state?.phase === 'hide', null, 15000);
await A.evaluate(() => { if (__ph.scene) __ph.scene.fog = null; });

// —— 1F / 2F 俯視（與平面圖對位用的相機）——
const OV = [[0, 34, 2.2], [0, 0, 2.1]];
await hideUi(A, true);
await A.evaluate(c => { __ph.teleport(0, 2, 0); __ph.setDebugCam(c); }, OV);
await A.waitForTimeout(700);
await A.screenshot({ path: SH + 'v27-overview-1f.png', animations: 'disabled' });
await A.evaluate(c => { __ph.teleport(0, 2, __ph.HOUSE2_STORY); __ph.setDebugCam(c); }, OV);
await A.waitForTimeout(500);
await A.screenshot({ path: SH + 'v27-overview-2f.png', animations: 'disabled' });

// —— 樓梯特寫：玩家視角（站在南跑中段朝休息平台看）——
await A.setViewportSize({ width: 1280, height: 800 });
await A.waitForTimeout(200);
await A.evaluate(() => {
  __ph.setDebugCam(null);
  const path = __ph.stairPath();
  const i = Math.floor(path.length * 0.18);
  const j = Math.floor(path.length * 0.38);
  __ph.teleport(path[i][0], path[i][2] + 0.12, path[i][1]);
  __ph.lookAt(path[j][0], path[j][2], 0.18);
});
await A.waitForTimeout(500);
await A.screenshot({ path: SH + 'v27-stairs-player.png', animations: 'disabled' });

// 更近的踏板／欄杆特寫
await A.evaluate(() => {
  const path = __ph.stairPath();
  const i = Math.floor(path.length * 0.22);
  const j = Math.floor(path.length * 0.32);
  __ph.teleport(path[i][0], path[i][2] + 0.05, path[i][1] + 0.15);
  __ph.lookAt(path[j][0], path[j][2], 0.55);
  __ph.cam.pitch = 0.55;
});
await A.waitForTimeout(400);
await A.screenshot({ path: SH + 'v27-stairs-closeup.png', animations: 'disabled' });

// 側看整座 U 梯（含休息平台與 2F 井口）
await A.evaluate(() => {
  const w = __ph.WELL;
  const midX = (w.x1 + w.x2) / 2, midZ = (w.z1 + w.z2) / 2;
  __ph.setDebugCam([[midX + 3.4, 2.15, midZ + 2.6], [midX, 1.15, midZ - 0.15]]);
});
await A.waitForTimeout(400);
await A.screenshot({ path: SH + 'v27-stairs-side.png', animations: 'disabled' });

// 2F 玩家視角：從客廳看向梯井護欄
await A.evaluate(() => {
  __ph.setDebugCam(null);
  const w = __ph.WELL;
  __ph.teleport((w.x1 + w.x2) / 2, w.z2 + 1.6, __ph.HOUSE2_STORY);
  __ph.lookAt((w.x1 + w.x2) / 2, (w.z1 + w.z2) / 2, 0.25);
});
await hideUi(A, false);
await A.waitForTimeout(500);
await A.screenshot({ path: SH + 'v27-2f-well.png', animations: 'disabled' });

// 小地圖 2F
await A.evaluate(() => __ph.minimap.tick(true));
await A.waitForTimeout(200);
await A.locator('#minimap').screenshot({ path: SH + 'v27-minimap-2f.png' });
await A.screenshot({ path: SH + 'v27-2f-desktop.png', animations: 'disabled' });

// 手機：走上 2F 看小地圖＋環境
await C.evaluate(() => {
  const path = __ph.stairPath();
  const last = path[path.length - 1];
  __ph.teleport(last[0] + 0.4, last[2], __ph.HOUSE2_STORY);
  __ph.lookAt(0, 0, 0.3);
  __ph.minimap.tick(true);
});
await C.waitForTimeout(600);
await C.screenshot({ path: SH + 'v27-phone-2f-390x844.png', animations: 'disabled' });
try { await C.locator('#minimap').screenshot({ path: SH + 'v27-minimap-2f-phone.png' }); } catch (e) { console.log('phone minimap crop fail', e.message); }

console.log('shots written');
await b.close();
