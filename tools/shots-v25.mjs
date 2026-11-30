// v25 小地圖截圖：福貓辦公室實際一局，桌面 + 手機尺寸（iPhone 12，hasTouch）。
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
const A = await mk('A', { viewport: { width: 1280, height: 800 } });
const C = await mk('C', { ...devices['iPhone 12'], defaultBrowserType: undefined, viewport: { width: 390, height: 844 } });
const waitFor = (p, fn, arg, t = 20000) => p.waitForFunction(fn, arg, { timeout: t });
const allWait = (fn, arg, t = 8000) => Promise.all([A, C].map(p => waitFor(p, fn, arg, t)));

await A.goto(URL + qs('hide=30&seekerhost=1')); await waitFor(A, () => __ph.ready, null, 60000);
await A.fill('#nameIn', '房主A'); await A.click('#createBtn'); await A.waitForSelector('#lobby:not(.hidden)', { timeout: 20000 });
const code = (await A.textContent('#roomCode')).trim();
await C.goto(URL + qs('room=' + code)); await waitFor(C, () => __ph.ready, null, 60000); await C.fill('#nameIn', '手機C'); await C.tap('#joinBtn');
await allWait(() => __ph.state?.players?.length === 2, null, 20000);
await A.click('#mapPick .mapBtn[data-map="lucky"]');
await allWait(() => __ph.curMap === 'lucky', null, 15000);
await A.click('#startBtn'); await allWait(() => __ph.state?.phase === 'hide', null, 15000);
// 讓鏡頭與小地圖有一點朝向，站在開放區能看到房間名
for (const p of [A, C]) {
  await p.evaluate(() => {
    // 開放辦公區 roughly plan (250, 200) → world 0, Z(-9)
    const K = .066, X = px => (px - 250) * K, Z = py => (py - 209) * K;
    __ph.teleport(X(250), Z(200), 0);
    __ph.lookAt(X(250), Z(160), .45);
  });
}
await A.waitForTimeout(800);
console.log('desktop mm', await A.evaluate(() => ({ vis: __ph.minimap.visible, room: __ph.minimap.roomName, mode: __ph.minimap.mode, marker: __ph.minimap.marker, size: (() => { const r = document.getElementById('minimap').getBoundingClientRect(); return [r.width, r.height, r.left, r.top]; })() })));
console.log('phone mm', await C.evaluate(() => ({ vis: __ph.minimap.visible, room: __ph.minimap.roomName, mode: __ph.minimap.mode, touch: document.body.classList.contains('touch'), vp: [innerWidth, innerHeight], size: (() => { const r = document.getElementById('minimap').getBoundingClientRect(); return [r.width, r.height, r.left, r.top]; })(), joy: (() => { const r = document.getElementById('joy').getBoundingClientRect(); return [r.width, r.left, r.top]; })() })));
await A.screenshot({ path: SH + 'v25-desktop-lucky.png', animations: 'disabled' });
await C.screenshot({ path: SH + 'v25-phone-lucky.png', animations: 'disabled' });
// 桌面放大
await A.keyboard.press('M');
await A.waitForTimeout(300);
await A.screenshot({ path: SH + 'v25-desktop-lucky-large.png', animations: 'disabled' });
await A.keyboard.press('M'); // hide — so next M restores
await A.keyboard.press('M');
// 特寫小地圖（桌面小、手機）
await A.locator('#minimap').screenshot({ path: SH + 'v25-minimap-desktop-crop.png' });
await C.locator('#minimap').screenshot({ path: SH + 'v25-minimap-phone-crop.png' });
console.log('wrote shots to', SH);
await b.close();
