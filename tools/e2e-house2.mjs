// v27 兩層樓透天：可走上 2F 再下來、高度會同步、2F 可變身、小地圖會換樓層。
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
const C = await mk('C-mobile', { ...devices['iPhone 12'], defaultBrowserType: undefined, viewport: { width: 390, height: 844 } });
const pages = [A, B, C];
const waitFor = (p, fn, arg, t = 20000) => p.waitForFunction(fn, arg, { timeout: t });
const allWait = (fn, arg, t = 8000) => Promise.all(pages.map(p => waitFor(p, fn, arg, t)));
const st = p => p.evaluate(() => { const s = __ph.state; const pls = s?.players; const list = Array.isArray(pls) ? pls : Object.values(pls || {}); return s && { map: s.map, phase: s.phase, seekMs: s.seekMs, players: list }; });

await A.goto(URL + qs('hide=25&seekerhost=1')); await waitFor(A, () => __ph.ready, null, 60000);
await A.fill('#nameIn', '房主A'); await A.click('#createBtn'); await A.waitForSelector('#lobby:not(.hidden)', { timeout: 20000 });
const code = (await A.textContent('#roomCode')).trim();
await B.goto(URL + qs('')); await waitFor(B, () => __ph.ready, null, 60000); await B.fill('#nameIn', '桌機B'); await B.fill('#codeIn', code); await B.click('#joinBtn');
await C.goto(URL + qs('room=' + code)); await waitFor(C, () => __ph.ready, null, 60000); await C.fill('#nameIn', '手機C'); await C.tap('#joinBtn');
await allWait(() => __ph.state?.players?.length === 3, null, 20000);

ok('大廳有兩層樓透天按鈕', (await A.evaluate(() => [...document.querySelectorAll('#mapPick .mapBtn')].map(b => b.dataset.map).join())) === 'home,office,lucky,house2');
const btnBox = await C.evaluate(() => [...document.querySelectorAll('#mapPick .mapBtn')].map(b => { const r = b.getBoundingClientRect(); return [r.left, r.right, r.width, r.bottom]; }));
ok('手機上四個地圖按鈕都在畫面內', btnBox.every(([l, r, w]) => l >= -1 && r <= 390 + 1 && w > 50), JSON.stringify(btnBox));

await A.click('#mapPick .mapBtn[data-map="house2"]');
await allWait(() => __ph.curMap === 'house2', null, 15000);
ok('選兩層樓透天會同步', (await Promise.all(pages.map(p => p.evaluate(() => __ph.curMap)))).every(m => m === 'house2'));
const seek = await st(A);
ok('預設找人 4 分鐘', seek.seekMs === 240000 && /4 分鐘/.test(await B.textContent('#seekTimeVal')), String(seek.seekMs) + ' ' + await B.textContent('#seekTimeVal'));

await A.click('#startBtn'); await allWait(() => __ph.state?.phase === 'hide', null, 15000);
ok('開局在 1F', (await A.evaluate(() => __ph.floor)) === 1 && (await A.evaluate(() => __ph.local.y)) < 0.5);

const path = await A.evaluate(() => __ph.stairPath());
ok('樓梯路徑有高度變化', path.length > 10 && path[0][1] < 0.4 && path[path.length - 1][1] > 2.4, JSON.stringify([path[0], path[path.length - 1], path.length]));

// 沿梯走：只改 xz，讓本機迴圈用 stairY 把人抬上去（不直接傳 y）
await B.evaluate(([x, z]) => { __ph.teleport(x, z, 0); }, [path[0][0], path[0][2]]);
let maxY = 0, minY = 99, jitter = 0, prevY = 0;
const ys = [];
for (const [x, _y, z] of path) {
  const y = await B.evaluate(([x, z]) => __ph.stepXZ(x, z), [x, z]);
  if (prevY && Math.abs(y - prevY) > 0.35) jitter++;
  prevY = y; ys.push(+y.toFixed(3)); if (y > maxY) maxY = y; if (y < minY) minY = y;
}
await B.evaluate(() => { const p = __ph.stairPath(); const last = p[p.length-1]; __ph.stepXZ(last[0] + 0.55, last[2]); });
const topY = await B.evaluate(() => __ph.local.y);
const floor2 = await B.evaluate(() => __ph.floor);
ok('走上 2F（沿梯 xz，高度連續上升）', topY > 2.4 && floor2 === 2, JSON.stringify({ topY, floor2, maxY, jitter, ys: ys.filter((_,i)=>i%5===0) }));
ok('上樓過程沒有大幅跳動（單步 < 0.35）', jitter <= 2, 'jitterSteps=' + jitter);

await B.waitForTimeout(400);
const ySync = await A.evaluate(() => {
  const s = __ph.state;
  const list = Array.isArray(s?.players) ? s.players : Object.values(s?.players || {});
  return { ys: list.map(q => [q.name, +((q.y || 0).toFixed(2)), q.role]), max: Math.max(0, ...list.map(q => q.y || 0)) };
});
ok('其他玩家看得到樓上的高度', ySync.max > 2.0, JSON.stringify(ySync));

await B.evaluate(() => __ph.minimap.tick(true));
const mm = await B.evaluate(() => ({ floor: __ph.floor, visible: __ph.minimap.visible, room: __ph.minimap.roomName, ids: __ph.minimap.roomIds }));
ok('小地圖在 2F 切換樓層', mm.floor === 2 && (mm.ids.includes('live2') || mm.ids.includes('dine2') || mm.ids.includes('kit2')), JSON.stringify(mm));

// 2F 變身
const prop2 = await A.evaluate(() => {
  const st = __ph.HOUSE2_STORY || 2.72;
  const i = __ph.PROPS.findIndex((p, i) => __ph.propMap(i) === 'house2' && (p[4] || 0) >= st - .2 && p[0] === 'loungeSofa');
  if (i < 0) return null;
  const q = __ph.propPos(i);
  return { i, x: q[0], y: q[1], z: q[2] };
});
ok('找得到 2F 沙發', !!prop2, JSON.stringify(prop2));
if (prop2) {
  // B is a hider
  await B.evaluate((p) => { __ph.teleport(p.x + 1.3, p.z, p.y); __ph.lookAt(p.x, p.z, .3); __ph.setTarget(p.i); }, prop2);
  await B.waitForTimeout(200);
  await B.keyboard.press('KeyF');
  await B.waitForTimeout(700);
  const got = await st(A);
  const pB = got.players.find(q => q.name === '桌機B');
  ok('可在 2F 變身', pB && pB.prop === prop2.i, JSON.stringify({ prop: pB?.prop, want: prop2.i, y: pB?.y }));
}

// 走回去 1F
for (const [x, _y, z] of [...path].reverse()) {
  await B.evaluate(([x, z]) => __ph.stepXZ(x, z), [x, z]);
}
const back = await B.evaluate(() => ({ y: __ph.local.y, floor: __ph.floor }));
ok('走下樓回到 1F', back.y < 0.6 && back.floor === 1, JSON.stringify(back));

ok('過程沒有頁面錯誤', errs.length === 0, errs.join(' | '));
const fail = results.filter(r => r[0] === 'FAIL').length;
const pass = results.filter(r => r[0] === 'PASS').length;
console.log(`\n${pass} passed, ${fail} failed, ${results.length} total`);
await b.close();
process.exit(fail ? 1 : 0);
