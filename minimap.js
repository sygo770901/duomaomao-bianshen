// 躲貓貓變身小地圖：用各圖既有的牆／房間資料畫俯視，只標本地玩家。
// 底圖快取，每幀只重畫自己的點與朝向。

function pip(x, z, poly) {
  let n = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)) n++;
  }
  return n % 2 === 1;
}

function area(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a) / 2;
}

function centroid(poly) {
  let x = 0, z = 0, a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const c = poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
    x += (poly[j][0] + poly[i][0]) * c; z += (poly[j][1] + poly[i][1]) * c; a += c;
  }
  if (Math.abs(a) < 1e-8) {
    for (const [px, pz] of poly) { x += px; z += pz; }
    return [x / poly.length, z / poly.length];
  }
  return [x / (3 * a), z / (3 * a)];
}

function bbox(poly) {
  let x1 = Infinity, z1 = Infinity, x2 = -Infinity, z2 = -Infinity;
  for (const [x, z] of poly) { if (x < x1) x1 = x; if (z < z1) z1 = z; if (x > x2) x2 = x; if (z > z2) z2 = z; }
  return { x1, z1, x2, z2 };
}

function roomAt(rooms, x, z) {
  // 面積小的優先，讓套在大開放區裡的小房間先被點到
  let best = null, bestA = Infinity;
  for (const r of rooms) {
    if (!r.poly || !pip(x, z, r.poly)) continue;
    const a = r._a ?? (r._a = area(r.poly));
    if (a < bestA) { best = r; bestA = a; }
  }
  return best;
}

export function homeMinimapLayout() {
  const segs = [];
  const wall = (x1, z1, x2, z2, kind = 'in') => segs.push({ x1, z1, x2, z2, kind });
  wall(-14.15, -9.15, 14.15, -9.15, 'out');
  wall(-6, 9.15, 14.15, 9.15, 'out');
  wall(-14.15, -9.15, -14.15, 6, 'out');
  wall(14.15, -9.15, 14.15, 9.15, 'out');
  wall(-14, 6, -12.5, 6); wall(-7.5, 6, -6, 6); wall(-6, 6, -6, 9.15);
  wall(-14.15, 6, -14.15, 9.15, 'glass'); wall(-14.15, 9.15, -6, 9.15, 'glass');
  wall(-3, -9, -3, -7.5); wall(-3, -4.5, -3, -3.5); wall(-3, 0.5, -3, 9);
  wall(-3, -3.5, 1, -3.5); wall(4, -3.5, 5.3, -3.5); wall(7.7, -3.5, 8.5, -3.5); wall(11.5, -3.5, 14, -3.5);
  wall(0, -9, 0, -3.5); wall(5, -9, 5, -3.5); wall(8, -9, 8, -3.5);
  wall(-3, 0.5, -2.6, 0.5); wall(0.4, 0.5, 5.6, 0.5); wall(8.6, 0.5, 14, 0.5);
  wall(5, 0.5, 5, 9);
  wall(11, -8.85, 11, -6.0, 'glass'); wall(11, -4.6, 13.85, -4.6, 'glass');
  const rect = (x1, x2, z1, z2) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
  const rooms = [
    { id: 'bath1', name: '浴室', short: '浴室', poly: rect(-3, 0, -9, -3.5) },
    { id: 'bedS', name: '小臥室', short: '小臥', poly: rect(0, 5, -9, -3.5) },
    { id: 'laundry', name: '洗衣間', short: '洗衣', poly: rect(5, 8, -9, -3.5) },
    { id: 'bathM', name: '主浴室', short: '主浴', poly: rect(8, 14, -9, -3.5) },
    { id: 'bed', name: '臥室', short: '臥室', poly: rect(-3, 5, 0.5, 9) },
    { id: 'master', name: '主臥', short: '主臥', poly: rect(5, 14, 0.5, 9) },
    { id: 'hall', name: '走道', short: '走道', poly: rect(-3, 14, -3.5, 0.5) },
    { id: 'balcony', name: '陽台', short: '陽台', poly: rect(-14, -6, 6, 9.15) },
    { id: 'entry', name: '玄關', short: '玄關', poly: rect(-14, -11, -9, -5.8) },
    { id: 'kitchen', name: '廚房', short: '廚房', poly: rect(-14, -3, -9, -5.8) },
    { id: 'live', name: '客廳', short: '客廳', poly: rect(-14, -3, -3, 6) },
  ];
  return {
    walls: segs,
    rooms,
    outline: rect(-14.15, 14.15, -9.15, 9.15),
    bounds: { x1: -14.15, x2: 14.15, z1: -9.15, z2: 9.15 },
  };
}

export function createMinimap({ root, getLayout, getPose, isHudOn, isTouch }) {
  const wrap = root;
  const base = wrap.querySelector('#minimapBase');
  const dot = wrap.querySelector('#minimapDot');
  const tab = document.getElementById('minimapTab');
  const btn = wrap.querySelector('#minimapHit');
  const bctx = base.getContext('2d');
  const dctx = dot.getContext('2d');

  let mode = 'small';
  try { const s = localStorage.getItem('ph-minimap'); if (s === 'small' || s === 'large' || s === 'off') mode = s; } catch { }
  let layout = null, roomId = null, cacheKey = '', cssW = 0, cssH = 0, dpr = 1;
  let marker = null; // { x, y, yaw } in css pixels
  let lastPose = null;

  function touch() { return typeof isTouch === 'function' ? !!isTouch() : !!isTouch; }
  function effective() {
    if (!isHudOn()) return 'off';
    if (mode === 'off') return 'off';
    if (touch() && mode === 'large') return 'small';
    return mode;
  }
  function cssSize() {
    const e = effective();
    if (e === 'off' || !layout) return [0, 0];
    const b = layout.bounds;
    const aspect = (b.x2 - b.x1) / Math.max(.01, b.z2 - b.z1);
    let maxW, maxH;
    if (touch()) { maxW = 148; maxH = 80; }
    else if (e === 'large') { maxW = 440; maxH = 280; }
    else { maxW = 220; maxH = 140; }
    let w = maxW, h = w / aspect;
    if (h > maxH) { h = maxH; w = h * aspect; }
    return [Math.round(w), Math.round(h)];
  }
  function persist() { try { localStorage.setItem('ph-minimap', mode); } catch { } }

  function worldTo(x, z) {
    const b = layout.bounds, pad = 8;
    const sx = (cssW - pad * 2) / (b.x2 - b.x1), sz = (cssH - pad * 2) / (b.z2 - b.z1);
    const s = Math.min(sx, sz);
    const ox = (cssW - (b.x2 - b.x1) * s) / 2, oz = (cssH - (b.z2 - b.z1) * s) / 2;
    return [ox + (x - b.x1) * s, oz + (z - b.z1) * s, s];
  }

  function pathPoly(ctx, poly) {
    ctx.beginPath();
    poly.forEach(([x, z], i) => { const [px, py] = worldTo(x, z); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath();
  }

  function paintBase() {
    if (!layout) return;
    const [w, h] = cssSize();
    cssW = w; cssH = h;
    dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [base, dot]) { c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr)); c.style.width = w + 'px'; c.style.height = h + 'px'; }
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, w, h);
    // 圓角底
    bctx.save();
    const r = 14;
    bctx.beginPath();
    bctx.moveTo(r, 0); bctx.arcTo(w, 0, w, h, r); bctx.arcTo(w, h, 0, h, r); bctx.arcTo(0, h, 0, 0, r); bctx.arcTo(0, 0, w, 0, r);
    bctx.closePath(); bctx.clip();
    bctx.fillStyle = '#f4ead8';
    bctx.fillRect(0, 0, w, h);
    if (layout.outline) {
      pathPoly(bctx, layout.outline);
      bctx.fillStyle = '#efe3cd';
      bctx.fill();
    }
    const here = roomId && layout.rooms.find(r => r.id === roomId);
    if (here) {
      pathPoly(bctx, here.poly);
      bctx.fillStyle = 'rgba(255, 140, 90, .42)';
      bctx.fill();
    }
    // 牆
    for (const s of layout.walls) {
      const [ax, ay] = worldTo(s.x1, s.z1), [bx, by] = worldTo(s.x2, s.z2);
      bctx.beginPath(); bctx.moveTo(ax, ay); bctx.lineTo(bx, by);
      if (s.kind === 'out') { bctx.strokeStyle = '#5a3d2b'; bctx.lineWidth = 2.2; bctx.setLineDash([]); }
      else if (s.kind === 'glass') { bctx.strokeStyle = '#7aa0b4'; bctx.lineWidth = 1.3; bctx.setLineDash([3, 2]); }
      else { bctx.strokeStyle = '#8a6a50'; bctx.lineWidth = 1.4; bctx.setLineDash([]); }
      bctx.stroke();
    }
    bctx.setLineDash([]);
    // 房間名（放得下才寫）
    const large = effective() === 'large';
    const fontPx = large ? 11 : 8;
    bctx.font = `600 ${fontPx}px system-ui, "Noto Sans TC", sans-serif`;
    bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
    for (const rm of layout.rooms) {
      const bb = bbox(rm.poly);
      const [cx, cy, s] = (() => { const [x, z] = centroid(rm.poly); const p = worldTo(x, z); return [p[0], p[1], p[2]]; })();
      const bw = (bb.x2 - bb.x1) * s, bh = (bb.z2 - bb.z1) * s;
      if (bw < 22 || bh < fontPx + 2) continue;
      const label = (large ? rm.name : (rm.short || rm.name));
      if (bctx.measureText(label).width > bw - 4) {
        const alt = rm.short || rm.name;
        if (alt !== label && bctx.measureText(alt).width <= bw - 4) {
          // use short
        } else continue;
      }
      const text = (bctx.measureText(label).width > bw - 4) ? (rm.short || rm.name) : label;
      if (bctx.measureText(text).width > bw - 4) continue;
      const hi = rm.id === roomId;
      bctx.fillStyle = hi ? 'rgba(90,40,16,.92)' : 'rgba(90,61,43,.72)';
      bctx.fillText(text, cx, cy);
    }
    if (layout.floorLabel) {
      const lab = layout.floorLabel;
      bctx.font = '700 11px system-ui, "Noto Sans TC", sans-serif';
      const tw = bctx.measureText(lab).width;
      const bx = w - tw - 14, by = 6;
      bctx.fillStyle = 'rgba(90,61,43,.82)';
      bctx.beginPath(); bctx.roundRect(bx, by, tw + 10, 16, 6); bctx.fill();
      bctx.fillStyle = '#fff8ee'; bctx.textAlign = 'left'; bctx.textBaseline = 'middle';
      bctx.fillText(lab, bx + 5, by + 8);
    }
    bctx.restore();
    cacheKey = [effective(), roomId || '', w, h, dpr, layout && layout.bounds.x1, layout && layout.floorLabel || ''].join('|');
  }

  function paintDot() {
    const [w, h] = [cssW, cssH];
    dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dctx.clearRect(0, 0, w, h);
    if (!marker || effective() === 'off') { marker = marker; return; }
    const { x, y, yaw } = marker;
    dctx.save();
    dctx.translate(x, y);
    dctx.rotate(yaw);
    // 朝向三角（前方 = 畫布 -Y，配合 worldTo 裡 +z 向下、玩家看 -z 為北／上）
    dctx.beginPath();
    dctx.moveTo(0, -9); dctx.lineTo(5.2, 3.5); dctx.lineTo(0, 1.2); dctx.lineTo(-5.2, 3.5);
    dctx.closePath();
    dctx.fillStyle = '#ff6f91';
    dctx.strokeStyle = '#fff';
    dctx.lineWidth = 1.2;
    dctx.fill(); dctx.stroke();
    dctx.beginPath(); dctx.arc(0, 1.4, 3.1, 0, Math.PI * 2);
    dctx.fillStyle = '#ff3d6e'; dctx.fill(); dctx.stroke();
    dctx.restore();
  }

  function applyChrome() {
    const e = effective();
    wrap.classList.toggle('hidden', !isHudOn() || e === 'off');
    wrap.classList.toggle('off', e === 'off');
    wrap.classList.toggle('large', e === 'large');
    wrap.classList.toggle('small', e === 'small');
    wrap.classList.toggle('touch', touch());
    const showTab = isHudOn() && mode === 'off';
    if (tab) { tab.classList.toggle('hidden', !showTab); tab.setAttribute('aria-hidden', showTab ? 'false' : 'true'); }
    wrap.setAttribute('aria-hidden', e === 'off' ? 'true' : 'false');
    if (btn) btn.title = touch() ? '點一下顯示或隱藏小地圖' : '點一下切換大小，按 M 亦可';
    const [cw, ch] = cssSize();
    if (e === 'off' || !cw) { wrap.style.width = ''; wrap.style.height = ''; }
    else { wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px'; }
    const gutter = (isHudOn() && e !== 'off' && touch()) ? Math.round(8 + cw + 8) : 0;
    document.body.style.setProperty('--ph-minimap-w', gutter ? gutter + 'px' : '0px');
  }

  function cycle() {
    if (!isHudOn()) return;
    if (touch()) mode = (mode === 'off') ? 'small' : 'off';
    else mode = mode === 'small' ? 'large' : mode === 'large' ? 'off' : 'small';
    persist();
    applyChrome();
    cacheKey = '';
    tick(true);
  }

  function projectPose(pose) {
    if (!layout || !pose) return null;
    const [x, y, s] = worldTo(pose.x, pose.z);
    // cam.yaw：鏡頭在玩家後方，dir=(sin yaw, cos yaw)；玩家面向相反
    // worldTo 裡 +z → 畫布 +y，面向方位角（畫布，0 = 上 = -z）為 atan2(faceX, -faceZ)
    const fx = -Math.sin(pose.yaw), fz = -Math.cos(pose.yaw);
    const yaw = Math.atan2(fx, -fz);
    return { x, y, yaw };
  }

  function tick(force) {
    applyChrome();
    if (!isHudOn()) return;
    // 只在兩層樓透天自動跟著樓層換圖；不要覆蓋測試或呼叫端用 setMap 指定的其他地圖。
    const fresh = typeof getLayout === 'function' ? getLayout() : layout;
    if (fresh && layout && layout.floorLabel && fresh.floorLabel && fresh.floorLabel !== layout.floorLabel) {
      layout = fresh; force = true;
    }
    const e = effective();
    if (e === 'off') return;
    const pose = getPose();
    const nextRoom = (layout && pose) ? (roomAt(layout.rooms, pose.x, pose.z)?.id || null) : null;
    const [w, h] = cssSize();
    const key = [e, nextRoom || '', w, h, Math.min(devicePixelRatio || 1, 2), layout && layout.bounds.x1, layout && layout.floorLabel || ''].join('|');
    if (force || key !== cacheKey || w !== cssW || h !== cssH) {
      roomId = nextRoom;
      paintBase();
    } else if (nextRoom !== roomId) {
      roomId = nextRoom;
      paintBase();
    }
    const m = projectPose(pose);
    const moved = !lastPose || !m || !marker
      || Math.abs(m.x - marker.x) > .2 || Math.abs(m.y - marker.y) > .2 || Math.abs(m.yaw - marker.yaw) > .02;
    if (force || moved) { marker = m; paintDot(); lastPose = pose; }
    else marker = m || marker;
  }

  function setMap(id) {
    layout = getLayout(id);
    roomId = null; cacheKey = ''; marker = null; lastPose = null;
    tick(true);
  }

  btn?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cycle(); });
  tab?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); mode = 'small'; persist(); applyChrome(); cacheKey = ''; tick(true); });
  addEventListener('keydown', e => {
    if (e.code !== 'KeyM' || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    e.preventDefault();
    cycle();
  });
  addEventListener('resize', () => { cacheKey = ''; tick(true); });

  applyChrome();
  return {
    setMap, tick, cycle,
    get mode() { return effective(); },
    get rawMode() { return mode; },
    get visible() { return isHudOn() && effective() !== 'off'; },
    get roomId() { return roomId; },
    get roomName() { return layout?.rooms.find(r => r.id === roomId)?.name || null; },
    get markerCount() { return (isHudOn() && effective() !== 'off' && marker) ? 1 : 0; },
    get marker() { return marker ? { ...marker } : null; },
    get roomIds() { return layout?.rooms?.map(r => r.id) || []; },
  };
}
