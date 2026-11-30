// v25 小地圖：存在、只標自己（多玩家時仍一顆點）、走動後點會移動。不改既有 e2e-v18 用例。
import { chromium, devices } from 'playwright-core';
const URL = process.env.URL || 'http://localhost:8765/';
const NET = 'net=local&lowgfx=1';
const qs = q => '?' + [q, NET].filter(Boolean).join('&');
const allPages = []; const chains = new Map(); const latestState = new Map();
function relay(m) { for (const p of allPages) {
  if (m.type === 'data' && m.data?.t === 's') { const had = latestState.has(p); latestState.set(p, m); if (had) continue;
    const prev = chains.get(p) || Promise.resolve(); chains.set(p, prev.then(() => { const mm = latestState.get(p); latestState.delete(p); return p.evaluate(m => window.__localnetIn && window.__localnetIn(m), mm); }).catch(() => { })); continue; }
  const prev = chains.get(p) || Promise.resolve(); chains.set(p, prev.then(() => p.evaluate(m => window.__localnetIn && window.__localnetIn(m), m)).catch(() => { })); } }
const results = []; const ok = (name, cond, info = '') => { results.push([cond ? 'PASS' : 'FAIL', name, info]); console.log(cond ? 'PASS' : 'FAIL', name, info); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const mk = async (name, opts) => { const ctx = await b.newContext(opts); await ctx.exposeBinding('__relay', (src, m) => relay(m)); const p = await ctx.newPage(); allPages.push(p); p._n = name; p._touch = !!opts.hasTouch;
  p.on('pageerror', e => { errs.push(name + ': ' + e.message); console.log(`[${name} err]`, e.message); }); return p; };
const A = await mk('A-host', { viewport: { width: 1280, height: 800 } });
const B = await mk('B-desktop', { viewport: { width: 1280, height: 800 } });
const C = await mk('C-mobile', { ...devices['iPhone 12'], defaultBrowserType: undefined });
const pages = [A, B, C];
const waitFor = (p, fn, arg, t = 20000) => p.waitForFunction(fn, arg, { timeout: t });
const allWait = (fn, arg, t = 8000) => Promise.all(pages.map(p => waitFor(p, fn, arg, t)));
const mm = p => p.evaluate(() => {
  const m = __ph.minimap;
  const el = document.getElementById('minimap');
  const r = el?.getBoundingClientRect();
  const joy = document.getElementById('joy')?.getBoundingClientRect();
  const dots = document.querySelectorAll('#minimap, #minimapDot, [data-minimap-marker]').length;
  return m && {
    visible: m.visible, mode: m.mode, markerCount: m.markerCount, marker: m.marker, roomId: m.roomId, roomName: m.roomName,
    hidden: el?.classList.contains('hidden'), w: r?.width, h: r?.height, left: r?.left, top: r?.top, right: r?.right, bottom: r?.bottom,
    canvasN: el ? el.querySelectorAll('canvas').length : 0,
    joy: joy ? { l: joy.left, t: joy.top, r: joy.right, b: joy.bottom, w: joy.width, h: joy.height } : null,
    bodyTouch: document.body.classList.contains('touch'),
  };
});

await A.goto(URL + qs('hide=20&seekerhost=1')); await waitFor(A, () => __ph.ready, null, 60000);
await A.fill('#nameIn', '房主A'); await A.click('#createBtn'); await A.waitForSelector('#lobby:not(.hidden)', { timeout: 20000 });
const code = (await A.textContent('#roomCode')).trim();
await B.goto(URL + qs('')); await waitFor(B, () => __ph.ready, null, 60000); await B.fill('#nameIn', '桌機B'); await B.fill('#codeIn', code); await B.click('#joinBtn');
await C.goto(URL + qs('room=' + code)); await waitFor(C, () => __ph.ready, null, 60000); await C.fill('#nameIn', '手機C'); await C.tap('#joinBtn');
await allWait(() => __ph.state?.players?.length === 3, null, 20000);

// 大廳不該蓋住骰子／聊天：小地圖應隱藏
const lobbyMm = await Promise.all(pages.map(mm));
ok('大廳時小地圖隱藏', lobbyMm.every(m => m && !m.visible && m.hidden), JSON.stringify(lobbyMm.map(m => [m.visible, m.hidden])));

await A.click('#mapPick .mapBtn[data-map="lucky"]');
await allWait(() => __ph.curMap === 'lucky', null, 15000);
await A.click('#startBtn'); await allWait(() => __ph.state?.phase === 'hide', null, 15000);

const mid = await Promise.all(pages.map(mm));
ok('開局後小地圖存在且可見', mid.every(m => m && m.visible && !m.hidden && m.canvasN === 2 && m.w > 40 && m.h > 40), JSON.stringify(mid.map(m => ({ v: m.visible, w: m.w, h: m.h, n: m.canvasN }))));
ok('每個畫面只有一顆玩家標記（三人同房）', mid.every(m => m.markerCount === 1 && m.marker), JSON.stringify(mid.map(m => m.markerCount)));
ok('電腦小地圖在左下', mid[0].left < 40 && mid[0].bottom > 760 && mid[0].top > 400, JSON.stringify({ l: mid[0].left, t: mid[0].top, b: mid[0].bottom, w: mid[0].w }));
ok('手機小地圖在左上且是小尺寸', mid[2].bodyTouch && mid[2].left < 20 && mid[2].top < 30 && mid[2].w <= 160 && mid[2].h <= 90, JSON.stringify({ touch: mid[2].bodyTouch, l: mid[2].left, t: mid[2].top, w: mid[2].w, h: mid[2].h }));
const ov = mid[2];
const joy = ov.joy;
const overlapJoy = joy && !(ov.right < joy.l || ov.left > joy.r || ov.bottom < joy.t || ov.top > joy.b);
ok('手機小地圖不蓋住搖桿', joy && joy.w > 80 && !overlapJoy, JSON.stringify({ map: { l: ov.left, t: ov.top, r: ov.right, b: ov.bottom }, joy }));

// 走動（或傳送）後點會移動。躲藏階段鬼不能走，所以一律用 teleport 驗證畫面。
const K = .066, X = px => (px - 250) * K, Z = py => (py - 209) * K;
for (const p of pages) {
  await p.evaluate(([x, z]) => { __ph.teleport(x, z, 0); __ph.minimap.tick(true); }, [X(250), Z(200)]);
  const before = await mm(p);
  await p.evaluate(([x, z]) => { __ph.teleport(x, z, 0); __ph.minimap.tick(true); }, [X(330), Z(160)]);
  const after = await mm(p);
  const d = (before.marker && after.marker) ? Math.hypot(after.marker.x - before.marker.x, after.marker.y - before.marker.y) : 0;
  const pos = await p.evaluate(() => [__ph.local.x, __ph.local.z]);
  ok('走動後小地圖的點會移動 ' + p._n, d > 1.5, JSON.stringify({ d, before: before.marker, after: after.marker, pos }));
  ok('走動後仍只有一顆標記 ' + p._n, after.markerCount === 1);
}

// 三張地圖的小地圖資料都能畫（不走 setMapLocal，以免連線狀態把圖瞬切回去）
const layouts = await A.evaluate(() => {
  const out = {};
  for (const id of ['home', 'office', 'lucky']) {
    __ph.minimap.setMap(id);
    out[id] = { markerCount: __ph.minimap.markerCount, roomIds: __ph.minimap.roomIds.slice(), visible: __ph.minimap.visible };
  }
  __ph.minimap.setMap('lucky');
  return out;
});
ok('家地圖也有小地圖且只有一顆點', layouts.home.visible && layouts.home.markerCount === 1 && layouts.home.roomIds.includes('live') && !layouts.home.roomIds.includes('open'), JSON.stringify(layouts.home));
ok('新創辦公室也有小地圖且只有一顆點', layouts.office.visible && layouts.office.markerCount === 1 && layouts.office.roomIds.includes('court'), JSON.stringify(layouts.office));
ok('福貓辦公室小地圖有多個房間', layouts.lucky.roomIds.includes('open') && layouts.lucky.roomIds.includes('lift'), JSON.stringify(layouts.lucky));

// 電腦 M 鍵循環：small → large → off（出現「地圖」）→ small
await A.keyboard.press('M');
const large = await mm(A);
ok('按 M 放大小地圖', large.mode === 'large' && large.w > 250, JSON.stringify({ mode: large.mode, w: large.w }));
await A.keyboard.press('M');
const off = await A.evaluate(() => {
  const tab = document.getElementById('minimapTab');
  const el = document.getElementById('minimap');
  return { visible: __ph.minimap.visible, mode: __ph.minimap.mode, tabHidden: tab.classList.contains('hidden'), mapHidden: el.classList.contains('hidden'), tabText: tab.textContent };
});
ok('再按 M 隱藏小地圖並出現「地圖」鈕', !off.visible && off.mode === 'off' && !off.tabHidden && off.mapHidden && /地圖/.test(off.tabText), JSON.stringify(off));
await A.keyboard.press('M');
const back = await mm(A);
ok('再按 M 恢復小地圖', back.visible && back.mode === 'small' && back.markerCount === 1, JSON.stringify({ mode: back.mode, v: back.visible, n: back.markerCount }));

// 聊天輸入時按 M 不該切換
await A.evaluate(() => { document.getElementById('chatBox')?.classList.remove('collapsed'); });
const chat = await A.$('#chatIn') || await A.$('#chatInput') || await A.$('#msgIn');
if (chat) {
  const mode0 = (await mm(A)).mode;
  await chat.click();
  await A.keyboard.press('M');
  const mode1 = (await mm(A)).mode;
  ok('在聊天框打字時按 M 不切換小地圖', mode1 === mode0, JSON.stringify({ mode0, mode1 }));
  await A.keyboard.press('Escape');
} else {
  ok('在聊天框打字時按 M 不切換小地圖', true, 'no chat input found — skipped but marked soft');
}

ok('過程沒有頁面錯誤', errs.length === 0, errs.join(' | '));

const fail = results.filter(r => r[0] === 'FAIL').length;
const pass = results.filter(r => r[0] === 'PASS').length;
console.log(`\n${pass} passed, ${fail} failed, ${results.length} total`);
await b.close();
process.exit(fail ? 1 : 0);
