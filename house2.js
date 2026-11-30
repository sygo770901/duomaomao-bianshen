// 兩層樓透天（v27）。1F＝plan-C（大客廳三房），2F＝plan-A（三房＋中央餐廳）。
// 平面圖像素 → 世界座標：1F、2F 各自等比縮放到同一進深後置中對齊。
// 樓梯是我們自己做的 U 形梯（踏板／踢板、欄杆、2F 梯井護欄），沒有抄未授權模型或程式。

export const STORY = 2.72;
export const K1 = 16 / 545;                 // 1F：plan-C 墨框寬 545px → 16 單位
export const K2 = (441 * K1) / 356;         // 2F：與 1F 同進深（約 12.95）
const C = { x0: 17, y0: 13, x1: 562, y1: 454 };
const A = { x0: 23, y0: 17, x1: 436, y1: 373 };
const CX = (C.x0 + C.x1) / 2, CZ = (C.y0 + C.y1) / 2;
const AX = (A.x0 + A.x1) / 2, AZ = (A.y0 + A.y1) / 2;
export const X1 = px => +((px - CX) * K1).toFixed(3);
export const Z1 = py => +((py - CZ) * K1).toFixed(3);
export const X2 = px => +((px - AX) * K2).toFixed(3);
export const Z2 = py => +((py - AZ) * K2).toFixed(3);

const WH = STORY, TI = .14, TH = 2.62;

// —— 樓梯（1F 中央走道，略伸入客廳北緣；對應 2F 餐廳／廚房通道）——
// 走道約 x=-2.13..1.34、z=-0.75..1.39。U 梯 2.70×2.00，西端為休息平台。
export const WELL = { x1: -1.74, x2: 0.96, z1: -0.53, z2: 1.47 };
const RUN_W = 0.90;          // 每跑寬（z）
const LAND_D = 0.92;         // 休息平台沿 x
const FLIGHT_L = (WELL.x2 - WELL.x1) - LAND_D; // ≈ 1.78
const N_RISERS = 8;          // 每跑 8 級，共 16，級高 0.17
const RISER = STORY / (N_RISERS * 2);
const TREAD = FLIGHT_L / (N_RISERS - 1);
const MID_H = STORY / 2;
const RAIL_H = 0.92;

function inRect(x, z, r) {
  return x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2;
}
export function inWell(x, z, pad = 0) {
  return x >= WELL.x1 - pad && x <= WELL.x2 + pad && z >= WELL.z1 - pad && z <= WELL.z2 + pad;
}
/** 走在梯面上時回傳連續高度，否則 null（不在梯上）。 */
export function stairY(x, z) {
  const { x1, x2, z1, z2 } = WELL;
  const landX = x1 + LAND_D;
  // 南跑：由東往西上樓（1F → 休息平台）
  if (z >= z2 - RUN_W - .04 && z <= z2 + .04 && x >= landX - .08 && x <= x2 + .04) {
    const t = (x2 - x) / FLIGHT_L;
    return Math.max(0, Math.min(MID_H, t * MID_H));
  }
  // 休息平台
  if (x >= x1 - .04 && x <= landX + .06 && z >= z1 - .04 && z <= z2 + .04) return MID_H;
  // 北跑：由西往東上樓（休息平台 → 2F）
  if (z >= z1 - .04 && z <= z1 + RUN_W + .04 && x >= landX - .08 && x <= x2 + .04) {
    const t = (x - landX) / FLIGHT_L;
    return Math.max(MID_H, Math.min(STORY, MID_H + t * (STORY - MID_H)));
  }
  return null;
}
export function playerFloor(y) { return y >= STORY - 0.35 ? 2 : 1; }
export function onUpperFloor(x, z, y) {
  if (y >= STORY - 0.35) return true;
  if (inWell(x, z, .1)) return false;
  return y >= STORY * .5;
}

export const BOUNDS = {
  x1: X1(C.x0) - .15, x2: X1(C.x1) + .15,
  z1: Z1(C.y0) - .15, z2: Z1(C.y1) + .15,
};

// 門口：平面圖上看得到的通道（1F 用 plan-C 像素）
const DOOR = 0.92;

export const HIDER_SPAWNS = [
  [X1(230), Z1(360)], [X1(280), Z1(350)], [X1(200), Z1(390)],
  [X1(380), Z1(360)], [X1(250), Z1(400)], [X1(160), Z1(340)],
].map(([x, z]) => [x, z]);
export const SEEKER_SPAWN = [X1(500), Z1(400)];
export const SEEKER_SPAWN2 = [X1(470), Z1(390)];
export const LOBBY_AT = [X1(250), Z1(370)];

export const WINDOW_HOLES = [];

export const HOUSE2_WALL = []; // 這張圖沒有要掛在外牆的特殊道具名

// ---------- 建殼 ----------
export function buildHouse2Shell({ THREE, root, colliders, wallMeshes, ceilings, LOW, mergeGeometries }) {
  const mat = (c, rough = .88) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
  const woodF = mat('#d8b48a', .9);
  const tileF = mat('#e8e0d2', .75);
  const bathF = mat('#d9e3e8', .7);
  const liveF = mat('#efe3cd', .88);
  const kitF = mat('#e5d5c0', .8);
  const balcF = mat('#c5cdd3', .85);
  const wallM = mat('#f3efe6');
  const wallOut = mat('#efe8dc');
  const ceilM = mat('#f7f4ee', .95);

  const addMesh = (geo, material, kind, y0, story) => {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = kind === 'wall'; m.receiveShadow = true;
    m.userData.kind = kind; m.userData.story = story || 1;
    root.add(m); wallMeshes.push(m);
    if (kind === 'ceiling') ceilings.push(m);
    return m;
  };
  const boxCol = (x1, x2, z1, z2, y1, y2, kind = 'wall') => {
    colliders.push({ x1, x2, z1, z2, y1, y2, kind });
  };
  // 水平或垂直牆（世界 xz），gaps 為沿該軸的 [t0,t1] 世界座標缺口
  function wallSeg(ax, az, bx, bz, y0, y1, kind, gaps, story, material) {
    const vert = Math.abs(bx - ax) < 1e-4;
    const a = vert ? az : ax, b = vert ? bz : bx;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const cuts = [[lo, lo], ...((gaps || []).map(([g0, g1]) => [Math.min(g0, g1), Math.max(g0, g1)])), [hi, hi]]
      .sort((p, q) => p[0] - q[0]);
    const t = TI, h = y1 - y0, cy = (y0 + y1) / 2;
    for (let i = 0; i < cuts.length - 1; i++) {
      const s0 = cuts[i][1], s1 = cuts[i + 1][0];
      if (s1 - s0 < .18) continue;
      const mid = (s0 + s1) / 2, len = s1 - s0;
      const geo = new THREE.BoxGeometry(vert ? t : len, h, vert ? len : t);
      const m = addMesh(geo, material || (kind === 'out' ? wallOut : wallM), 'wall', y0, story);
      if (vert) m.position.set(ax, cy, mid); else m.position.set(mid, cy, az);
      if (vert) boxCol(ax - t / 2, ax + t / 2, s0, s1, y0, y1);
      else boxCol(s0, s1, az - t / 2, az + t / 2, y0, y1);
    }
  }
  function floorRect(x1, x2, z1, z2, y, material, story, hole) {
    // 若有 hole，切成最多 4 塊
    const parts = hole ? punch(x1, x2, z1, z2, hole) : [[x1, x2, z1, z2]];
    for (const [a, b, c, d] of parts) {
      if (b - a < .05 || d - c < .05) continue;
      const geo = new THREE.BoxGeometry(b - a, .08, d - c);
      const m = addMesh(geo, material, 'floor', y, story);
      m.position.set((a + b) / 2, y - .04, (c + d) / 2);
      boxCol(a, b, c, d, y - .08, y, 'floor');
    }
  }
  function punch(x1, x2, z1, z2, h) {
    const hx1 = Math.max(x1, h.x1), hx2 = Math.min(x2, h.x2);
    const hz1 = Math.max(z1, h.z1), hz2 = Math.min(z2, h.z2);
    if (hx2 <= hx1 || hz2 <= hz1) return [[x1, x2, z1, z2]];
    return [
      [x1, x2, z1, hz1],
      [x1, x2, hz2, z2],
      [x1, hx1, hz1, hz2],
      [hx2, x2, hz1, hz2],
    ];
  }
  function ceilRect(x1, x2, z1, z2, y, story, hole) {
    const parts = hole ? punch(x1, x2, z1, z2, hole) : [[x1, x2, z1, z2]];
    for (const [a, b, c, d] of parts) {
      if (b - a < .05 || d - c < .05) continue;
      const geo = new THREE.BoxGeometry(b - a, .06, d - c);
      const m = addMesh(geo, ceilM, 'ceiling', y, story);
      m.position.set((a + b) / 2, y + .03, (c + d) / 2);
    }
  }

  // 草地
  {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#8fce7a', roughness: 1 }));
    g.rotation.x = -Math.PI / 2; g.position.y = -.04; g.receiveShadow = true; g.userData.kind = 'floor'; g.userData.story = 0;
    root.add(g); wallMeshes.push(g);
  }

  // ===== 1F 牆（plan-C 像素）=====
  const y0 = 0, y1 = STORY;
  // 外牆（含凸出陽台、東北空調平台）
  // 北：左臥室北 y=90 x=41-217；中／右臥 y=60 x=217-454；東衛浴北 y=60 x=454-557；空調台 y=13 x=517-562
  wallSeg(X1(41), Z1(90), X1(217), Z1(90), y0, y1, 'out', [], 1);
  wallSeg(X1(217), Z1(60), X1(557), Z1(60), y0, y1, 'out', [], 1);
  wallSeg(X1(517), Z1(13), X1(562), Z1(13), y0, y1, 'out', [], 1);
  wallSeg(X1(517), Z1(13), X1(517), Z1(60), y0, y1, 'out', [], 1);
  wallSeg(X1(562), Z1(13), X1(562), Z1(428), y0, y1, 'out', [], 1);
  // 南主牆，入口缺口（箭頭處）約 x=484-534
  wallSeg(X1(174), Z1(425), X1(557), Z1(425), y0, y1, 'out', [[X1(484), X1(534)]], 1);
  // 西：陽台與左臥
  wallSeg(X1(41), Z1(90), X1(41), Z1(217), y0, y1, 'out', [], 1);
  wallSeg(X1(17), Z1(330), X1(17), Z1(454), y0, y1, 'out', [], 1);
  wallSeg(X1(17), Z1(330), X1(130), Z1(330), y0, y1, 'out', [[X1(80), X1(120)]], 1); // 陽台通往客廳
  wallSeg(X1(17), Z1(454), X1(121), Z1(454), y0, y1, 'out', [], 1);
  wallSeg(X1(121), Z1(425), X1(121), Z1(454), y0, y1, 'out', [], 1);
  wallSeg(X1(174), Z1(281), X1(174), Z1(425), y0, y1, 'out', [], 1);
  wallSeg(X1(41), Z1(217), X1(17), Z1(217), y0, y1, 'out', [], 1);
  wallSeg(X1(17), Z1(217), X1(17), Z1(330), y0, y1, 'out', [], 1);

  // 內牆 1F
  // 左臥東牆 x=217 y=90-217，門在南（通走道）
  wallSeg(X1(217), Z1(60), X1(217), Z1(217), y0, y1, 'in', [[Z1(185), Z1(185) + DOOR]], 1);
  // 中／右臥隔牆 x=335 y=60-208，右臥門在南
  wallSeg(X1(335), Z1(60), X1(335), Z1(208), y0, y1, 'in', [], 1);
  // 右臥東牆 x=454 y=60-208
  wallSeg(X1(454), Z1(60), X1(454), Z1(228), y0, y1, 'in', [[Z1(175), Z1(175) + DOOR]], 1);
  // 臥室南牆 y=208：中臥、右臥，門開向走道
  wallSeg(X1(217), Z1(208), X1(335), Z1(208), y0, y1, 'in', [[X1(250), X1(250) + DOOR]], 1);
  wallSeg(X1(335), Z1(208), X1(454), Z1(208), y0, y1, 'in', [[X1(360), X1(360) + DOOR]], 1);
  // 左臥南／西衛北 y=217 x=41-217，西衛門在東
  wallSeg(X1(41), Z1(217), X1(217), Z1(217), y0, y1, 'in', [[X1(150), X1(150) + DOOR]], 1);
  wallSeg(X1(175), Z1(217), X1(175), Z1(281), y0, y1, 'in', [[Z1(235), Z1(235) + DOOR]], 1);
  // 走道南牆 y=281：通往客廳的大口（x≈294-335）
  wallSeg(X1(17), Z1(281), X1(454), Z1(281), y0, y1, 'in', [[X1(292), X1(338)]], 1);
  // 東側衛浴／廚房隔牆 y=228 x=454-557，門在中
  wallSeg(X1(454), Z1(228), X1(557), Z1(228), y0, y1, 'in', [[X1(490), X1(530)]], 1);
  // 東粉面盆間：右臥南、走道東
  wallSeg(X1(377), Z1(208), X1(377), Z1(281), y0, y1, 'in', [[Z1(230), Z1(230) + DOOR]], 1);
  // 廚房西牆下段（與餐廳之間），下緣開放
  wallSeg(X1(454), Z1(228), X1(454), Z1(293), y0, y1, 'in', [[Z1(250), Z1(250) + DOOR]], 1);

  // 1F 地板（梯井挖洞）
  const well = WELL;
  floorRect(X1(41), X1(217), Z1(90), Z1(217), 0, woodF, 1);           // 左臥
  floorRect(X1(41), X1(175), Z1(217), Z1(281), 0, bathF, 1);          // 西衛
  floorRect(X1(217), X1(335), Z1(60), Z1(208), 0, woodF, 1);          // 中臥
  floorRect(X1(335), X1(454), Z1(60), Z1(208), 0, woodF, 1);          // 右臥
  floorRect(X1(377), X1(454), Z1(208), Z1(281), 0, bathF, 1);         // 粉廁
  floorRect(X1(454), X1(557), Z1(60), Z1(228), 0, bathF, 1);          // 東衛
  floorRect(X1(454), X1(557), Z1(228), Z1(332), 0, kitF, 1);          // 廚房
  floorRect(X1(130), X1(335), Z1(281), Z1(425), 0, liveF, 1, well);   // 客廳（可能切到梯）
  floorRect(X1(335), X1(454), Z1(281), Z1(425), 0, liveF, 1);         // 餐廳
  floorRect(X1(217), X1(335), Z1(208), Z1(281), 0, woodF, 1, well);   // 走道
  floorRect(X1(17), X1(130), Z1(330), Z1(454), 0, balcF, 1);          // 陽台
  floorRect(X1(517), X1(562), Z1(13), Z1(60), 0, balcF, 1);           // 空調平台
  // 走道／客廳被梯井切到的剩餘由 punch 處理；補客廳東／西若沒蓋到的走廊
  floorRect(X1(174), X1(217), Z1(281), Z1(425), 0, liveF, 1);
  ceilRect(X1(17), X1(562), Z1(13), Z1(454), STORY - .02, 1, well);

  // ===== 2F 牆（plan-A 像素）=====
  const y2 = STORY, y3 = STORY * 2;
  wallSeg(X2(23), Z2(17), X2(436), Z2(17), y2, y3, 'out', [], 2);
  wallSeg(X2(23), Z2(17), X2(23), Z2(371), y2, y3, 'out', [], 2);
  wallSeg(X2(436), Z2(17), X2(436), Z2(371), y2, y3, 'out', [], 2);
  wallSeg(X2(23), Z2(371), X2(436), Z2(371), y2, y3, 'out', [], 2);
  // 陽台南牆 y=101 x=23-151，門通往西側臥
  wallSeg(X2(23), Z2(101), X2(151), Z2(101), y2, y3, 'in', [[X2(110), X2(110) + DOOR]], 2);
  // 西側臥東牆 x=151 y=101-273，門通走道／餐廳
  wallSeg(X2(151), Z2(101), X2(151), Z2(273), y2, y3, 'in', [[Z2(160), Z2(160) + DOOR]], 2);
  // 西南臥北牆 y=273 x=23-151，門在東
  wallSeg(X2(23), Z2(273), X2(151), Z2(273), y2, y3, 'in', [[X2(115), X2(115) + DOOR]], 2);
  wallSeg(X2(151), Z2(246), X2(151), Z2(371), y2, y3, 'in', [[Z2(300), Z2(300) + DOOR]], 2);
  // 廚房南牆 y=181 x=151-289，門通餐廳
  wallSeg(X2(151), Z2(181), X2(289), Z2(181), y2, y3, 'in', [[X2(210), X2(210) + DOOR]], 2);
  // 廚房／東臥隔牆 x=289 y=49-213
  wallSeg(X2(289), Z2(49), X2(289), Z2(259), y2, y3, 'in', [[Z2(200), Z2(200) + DOOR]], 2);
  // 東臥北在外牆上；南接到衛浴 y=259
  wallSeg(X2(289), Z2(259), X2(436), Z2(259), y2, y3, 'in', [[X2(320), X2(320) + DOOR]], 2);
  // 衛浴西牆 x=304 y=259-371，門通客廳
  wallSeg(X2(304), Z2(259), X2(304), Z2(371), y2, y3, 'in', [[Z2(300), Z2(300) + DOOR]], 2);

  floorRect(X2(23), X2(151), Z2(17), Z2(101), STORY, balcF, 2);
  floorRect(X2(23), X2(151), Z2(101), Z2(273), STORY, woodF, 2);
  floorRect(X2(23), X2(151), Z2(273), Z2(371), STORY, woodF, 2);
  floorRect(X2(151), X2(289), Z2(17), Z2(181), STORY, kitF, 2);
  floorRect(X2(289), X2(430), Z2(49), Z2(259), STORY, woodF, 2);
  floorRect(X2(151), X2(304), Z2(181), Z2(371), STORY, liveF, 2, well); // 餐廳＋客廳，梯井
  floorRect(X2(304), X2(430), Z2(259), Z2(371), STORY, bathF, 2);
  ceilRect(X2(23), X2(436), Z2(17), Z2(371), STORY * 2 - .02, 2);

  buildStairs(THREE, root, colliders, wallMeshes, addMesh);

  // 燈光
  root.add(new THREE.AmbientLight('#fff1dc', LOW ? .5 : .35));
  if (!LOW) {
    for (const [x, z, y] of [
      [X1(250), Z1(360), 2.35], [X1(400), Z1(240), 2.35], [X1(100), Z1(150), 2.35],
      [X2(240), Z2(230), STORY + 2.35], [X2(80), Z2(180), STORY + 2.35], [X2(350), Z2(150), STORY + 2.35],
    ]) {
      const l = new THREE.PointLight('#ffe2b8', 5.5, 10, 1.5); l.position.set(x, y, z); root.add(l);
    }
  }
}

function buildStairs(THREE, root, colliders, wallMeshes, addMesh) {
  const { x1, x2, z1, z2 } = WELL;
  const landX = x1 + LAND_D;
  const wood = new THREE.MeshStandardMaterial({ color: '#c4a06a', roughness: .55 });
  const riseM = new THREE.MeshStandardMaterial({ color: '#a88454', roughness: .7 });
  const railM = new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: .5 });
  const balM = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: .4 });
  const postM = new THREE.MeshStandardMaterial({ color: '#5a3d2b', roughness: .5 });
  const geoms = { wood: [], rise: [], rail: [], bal: [], post: [] };
  const push = (key, geo, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo); m.position.set(x, y, z); m.rotation.y = ry; m.updateMatrix();
    geo.applyMatrix4(m.matrix); geoms[key].push(geo);
  };
  const col = (x1, x2, z1, z2, y1, y2) => colliders.push({ x1, x2, z1, z2, y1, y2, kind: 'wall' });

  // 每級：踏板厚 4.5cm、微出沿；踢板厚 2cm
  function flight(xStart, xDir, zMid, y0, y1, n) {
    // xStart = 第一級踏板中心 x；xDir = ±1（向東／向西）
    for (let i = 0; i < n; i++) {
      const yTop = y0 + (i + 1) * RISER;
      const xC = xStart + xDir * (i * TREAD);
      const zC = zMid;
      // tread
      const tg = new THREE.BoxGeometry(TREAD + .03, .045, RUN_W - .02);
      push('wood', tg, xC, yTop - .022, zC);
      // riser under the nosing
      const rg = new THREE.BoxGeometry(.02, RISER, RUN_W - .04);
      push('rise', rg, xC - xDir * (TREAD / 2 - .01), yTop - RISER / 2, zC);
      // 走面不另做 AABB（用 stairY 連續高度，避免一格一格卡住）
    }
  }
  // 南跑：東 → 西 上樓。第一級在東端內側。
  const southZ = z2 - RUN_W / 2;
  const northZ = z1 + RUN_W / 2;
  flight(x2 - TREAD / 2, -1, southZ, 0, MID_H, N_RISERS);
  // 休息平台
  {
    const lg = new THREE.BoxGeometry(LAND_D + .04, .07, z2 - z1 + .04);
    push('wood', lg, x1 + LAND_D / 2, MID_H - .03, (z1 + z2) / 2);
  }
  // 北跑：西 → 東 上樓
  flight(landX + TREAD / 2, +1, northZ, MID_H, STORY, N_RISERS);

  // 側弦板：順著跑傾斜的厚板（外側＋內側），看起來像真實梯幫
  function stringer(xA, xB, z, yA, yB) {
    const len = Math.hypot(xB - xA, yB - yA) + .04;
    const g = new THREE.BoxGeometry(len, .12, .04);
    const mesh = new THREE.Mesh(g);
    mesh.position.set((xA + xB) / 2, (yA + yB) / 2 - .01, z);
    mesh.rotation.z = -Math.atan2(yB - yA, xB - xA);
    mesh.updateMatrix();
    g.applyMatrix4(mesh.matrix);
    geoms.rise.push(g);
  }
  // 只做外側弦板，中間留空，避免斜板穿過梯井看起來雜亂
  // 弦板在這個視角容易穿過客廳，U 梯改以踏板＋踢板＋欄杆為主。
  // 西端休息平台外牆（封住 U 底）
  {
    const g = new THREE.BoxGeometry(.05, MID_H + .08, z2 - z1);
    push('rise', g, x1 + .02, (MID_H + .08) / 2, (z1 + z2) / 2);
    col(x1 - .04, x1 + .08, z1, z2, 0, MID_H + .1);
  }

  // 欄杆＋小柱：南跑北緣（開側）、北跑南緣、平台開側、2F 梯井
  function railRun(xA, xB, z, yFn, posts) {
    const steps = Math.max(2, Math.round(Math.abs(xB - xA) / .22));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = xA + (xB - xA) * t, y = yFn(x);
      const bg = new THREE.BoxGeometry(.028, RAIL_H, .028);
      push('bal', bg, x, y + RAIL_H / 2, z);
    }
    // 扶手
    const len = Math.abs(xB - xA) + .04;
    const y0 = yFn(xA) + RAIL_H, y1 = yFn(xB) + RAIL_H;
    const midY = (y0 + y1) / 2, dy = y1 - y0;
    const hg = new THREE.BoxGeometry(len, .045, .05);
    const mesh = new THREE.Mesh(hg);
    const ang = Math.atan2(dy, xB - xA);
    mesh.position.set((xA + xB) / 2, midY, z);
    mesh.rotation.z = -ang;
    mesh.updateMatrix();
    hg.applyMatrix4(mesh.matrix);
    geoms.rail.push(hg);
  }
  const ySouth = x => {
    const t = (x2 - x) / FLIGHT_L;
    return Math.max(0, Math.min(MID_H, t * MID_H));
  };
  const yNorth = x => {
    const t = (x - landX) / FLIGHT_L;
    return Math.max(MID_H, Math.min(STORY, MID_H + t * (STORY - MID_H)));
  };
  // 南跑內側（北面）欄杆
  railRun(x2 - .05, landX + .05, z2 - RUN_W + .03, ySouth);
  // 北跑內側（南面）欄杆
  railRun(landX + .05, x2 - .05, z1 + RUN_W - .03, yNorth);
  // 平台東側開口處的短欄（中間縫）
  {
    const zA = z1 + RUN_W, zB = z2 - RUN_W;
    if (zB - zA > .15) {
      const steps = 3;
      for (let i = 0; i <= steps; i++) {
        const z = zA + (zB - zA) * (i / steps);
        const bg = new THREE.BoxGeometry(.028, RAIL_H, .028);
        push('bal', bg, landX, MID_H + RAIL_H / 2, z);
      }
      const hg = new THREE.BoxGeometry(.05, .045, zB - zA + .04);
      push('rail', hg, landX, MID_H + RAIL_H, (zA + zB) / 2);
    }
  }
  // 新柱：四角＋平台轉角
  function newel(x, z, y, h) {
    const g = new THREE.BoxGeometry(.07, h, .07);
    push('post', g, x, y + h / 2, z);
  }
  newel(x2 - .02, z2 - RUN_W + .03, 0, RAIL_H + .08);
  newel(landX, z2 - RUN_W + .03, MID_H, RAIL_H + .08);
  newel(landX, z1 + RUN_W - .03, MID_H, RAIL_H + .08);
  newel(x2 - .02, z1 + RUN_W - .03, STORY, RAIL_H + .08);

  // 先把 1F／兩層共用的梯件加進去
  const mats = { wood, rise: riseM, rail: railM, bal: balM, post: postM };
  for (const [key, arr] of Object.entries(geoms)) {
    for (const geo of arr) {
      const m = new THREE.Mesh(geo, mats[key] || wood);
      m.castShadow = true; m.receiveShadow = true;
      m.userData.kind = key === 'wood' || key === 'rise' ? 'floor' : 'wall';
      m.userData.story = 'both';
      root.add(m); wallMeshes.push(m);
    }
  }
  for (const k of Object.keys(geoms)) geoms[k] = [];
  const add2 = (key, geo) => {
    const m = new THREE.Mesh(geo, mats[key] || wood);
    m.castShadow = true; m.receiveShadow = true;
    m.userData.kind = 'wall'; m.userData.story = 2;
    root.add(m); wallMeshes.push(m);
  };

  // 2F 梯井護欄：圍繞井口，北跑東端入口處留空
  function wellRail(ax, az, bx, bz) {
    const vert = Math.abs(bx - ax) < 1e-4;
    const len = vert ? Math.abs(bz - az) : Math.abs(bx - ax);
    const midX = (ax + bx) / 2, midZ = (az + bz) / 2;
    const n = Math.max(2, Math.round(len / .22));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const bg = new THREE.BoxGeometry(.028, RAIL_H, .028);
      push('bal', bg, x, STORY + RAIL_H / 2, z);
    }
    const hg = new THREE.BoxGeometry(vert ? .05 : len + .04, .045, vert ? len + .04 : .05);
    push('rail', hg, midX, STORY + RAIL_H, midZ);
    // 低碰撞，避免人從井口掉下去
    if (vert) col(ax - .04, ax + .04, Math.min(az, bz), Math.max(az, bz), STORY, STORY + RAIL_H);
    else col(Math.min(ax, bx), Math.max(ax, bx), az - .04, az + .04, STORY, STORY + RAIL_H);
  }
  // 南緣、西緣、東緣（南半；北半是上樓口要留空）
  wellRail(x1, z2, x2, z2);
  wellRail(x1, z1, x1, z2);
  wellRail(x2, z2, x2, z1 + RUN_W + .12);
  wellRail(x1, z1, x2 - TREAD * 1.2, z1); // 北緣留出入口
  newel(x1, z2, STORY, RAIL_H + .08);
  newel(x2, z2, STORY, RAIL_H + .08);
  newel(x1, z1, STORY, RAIL_H + .08);
  newel(x2, z1 + RUN_W + .12, STORY, RAIL_H + .08);

  // 剩下的是 2F 梯井護欄與新柱
  for (const [key, arr] of Object.entries(geoms)) {
    for (const geo of arr) {
      const m = new THREE.Mesh(geo, mats[key] || wood);
      m.castShadow = true; m.receiveShadow = true;
      m.userData.kind = 'wall';
      m.userData.story = 2;
      root.add(m); wallMeshes.push(m);
    }
  }
}

// ---------- 家具（可變身）[名稱, x, z, 轉角°, y] ----------
const P = [];
const p = (n, x, z, r = 0, y = 0) => P.push([n, x, z, r, y]);

// 1F 左臥（粉床）
p('bedDouble', X1(90), Z1(140), 90);
p('cabinetBedDrawerTable', X1(55), Z1(110), 90);
p('cabinetBedDrawerTable', X1(55), Z1(170), 90);
p('lampRoundTable', X1(55), Z1(140), 90, .55);
p('rugRectangle', X1(120), Z1(155), 0);
// 中臥
p('bedDouble', X1(276), Z1(120), 180);
p('cabinetBedDrawerTable', X1(240), Z1(80), 0);
p('rugRound', X1(290), Z1(145), 0);
p('loungeChair', X1(250), Z1(165), 40);
// 右臥
p('bedDouble', X1(390), Z1(120), 180);
p('cabinetBedDrawerTable', X1(425), Z1(80), 0);
p('cabinetBedDrawerTable', X1(355), Z1(80), 0);
p('desk', X1(430), Z1(170), -90);
p('chairDesk', X1(410), Z1(170), 90);
// 西衛
p('toilet', X1(70), Z1(245), 90);
p('bathroomSink', X1(130), Z1(250), 180);
// 粉廁
p('toilet', X1(400), Z1(245), -90);
p('bathroomSink', X1(420), Z1(250), 180);
// 東衛（淋浴）
p('shower', X1(520), Z1(120), 0);
p('bathroomSink', X1(500), Z1(180), 90);
p('bathroomSink', X1(500), Z1(205), 90);
p('dryer', X1(540), Z1(200), -90);
// 廚房（東牆往南）
p('kitchenFridgeLarge', X1(530), Z1(250), -90);
p('kitchenStoveElectric', X1(530), Z1(280), -90);
p('kitchenSink', X1(530), Z1(305), -90);
p('kitchenCabinet', X1(530), Z1(265), -90);
p('kitchenCabinetDrawer', X1(530), Z1(320), -90);
p('hoodModern', X1(530), Z1(280), -90, 1.55);
p('trashcan', X1(500), Z1(250), 0);
// 餐廳
p('table', X1(395), Z1(350), 0);
p('chairCushion', X1(375), Z1(335), 180);
p('chairCushion', X1(415), Z1(335), 180);
p('chairCushion', X1(375), Z1(365), 0);
p('chairCushion', X1(415), Z1(365), 0);
p('plantSmall2', X1(395), Z1(350), 0, .75);
// 客廳
p('loungeSofa', X1(200), Z1(360), 90);
p('loungeSofa', X1(255), Z1(320), 180);
p('tableCoffee', X1(240), Z1(355), 0);
p('loungeChair', X1(300), Z1(380), -30);
p('cabinetTelevision', X1(230), Z1(410), 0);
p('sideTable', X1(175), Z1(330), 0);
p('lampRoundFloor', X1(175), Z1(310), 0);
p('plantSmall1', X1(310), Z1(410), 0);
p('rugRectangle', X1(240), Z1(360), 0);
// 陽台
p('pottedPlant', X1(50), Z1(380), 0);
p('pottedPlant', X1(80), Z1(400), 90);
p('loungeChair', X1(70), Z1(360), 90);
p('rugDoormat', X1(510), Z1(415), 0);

// 2F 陽台
p('pottedPlant', X2(50), Z2(50), 0, STORY);
p('sideTable', X2(70), Z2(40), 0, STORY);
// 西側臥
p('bedDouble', X2(70), Z2(180), 90, STORY);
p('cabinetBedDrawerTable', X2(40), Z2(140), 90, STORY);
p('lampRoundTable', X2(40), Z2(180), 90, STORY + .55);
p('rugRectangle', X2(90), Z2(190), 0, STORY);
// 西南臥
p('bedSingle', X2(70), Z2(320), 90, STORY);
p('desk', X2(50), Z2(350), 180, STORY);
p('chairDesk', X2(50), Z2(330), 0, STORY);
p('bookcaseOpenLow', X2(120), Z2(350), 180, STORY);
// 廚房
p('kitchenSink', X2(200), Z2(50), 0, STORY);
p('kitchenSink', X2(230), Z2(50), 0, STORY);
p('kitchenStoveElectric', X2(170), Z2(50), 0, STORY);
p('kitchenFridge', X2(270), Z2(70), -90, STORY);
p('hoodModern', X2(170), Z2(50), 0, STORY + 1.55);
p('kitchenCabinetUpper', X2(200), Z2(50), 0, STORY + 1.55);
p('kitchenCabinetUpper', X2(230), Z2(50), 0, STORY + 1.55);
p('trashcan', X2(255), Z2(55), 0, STORY);
// 東臥
p('bedDouble', X2(360), Z2(120), 180, STORY);
p('cabinetBedDrawerTable', X2(400), Z2(80), 0, STORY);
p('desk', X2(400), Z2(200), -90, STORY);
p('chairDesk', X2(380), Z2(200), 90, STORY);
p('bookcaseClosedDoors', X2(310), Z2(80), 0, STORY);
p('rugRectangle', X2(360), Z2(150), 0, STORY);
// 餐廳
// 梯井佔了平面圖上的餐廳中央，餐桌改放到客廳北緣、井口南側
p('table', X2(220), Z2(285), 0, STORY);
p('chairCushion', X2(200), Z2(270), 180, STORY);
p('chairCushion', X2(240), Z2(270), 180, STORY);
p('chairCushion', X2(200), Z2(300), 0, STORY);
p('chairCushion', X2(240), Z2(300), 0, STORY);
// 客廳
p('loungeSofa', X2(220), Z2(320), 180, STORY);
p('tableCoffee', X2(220), Z2(305), 0, STORY);
p('cabinetTelevision', X2(220), Z2(355), 0, STORY);
p('loungeChair', X2(170), Z2(300), 90, STORY);
p('plantSmall3', X2(270), Z2(350), 0, STORY);
p('rugRound', X2(220), Z2(310), 0, STORY);
// 衛浴
p('toilet', X2(400), Z2(340), -90, STORY);
p('bathroomSink', X2(360), Z2(280), 0, STORY);
p('showerRound', X2(340), Z2(340), 0, STORY);

export const PROPS = P;
export const DECOR = [];

export function minimapLayout(floor = 1) {
  const segs = [];
  const wall = (x1, z1, x2, z2, kind = 'in') => segs.push({ x1, z1, x2, z2, kind });
  const rooms = [];
  const rect = (x1, x2, z1, z2) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
  if (floor === 1) {
    wall(X1(41), Z1(90), X1(217), Z1(90), 'out');
    wall(X1(217), Z1(60), X1(557), Z1(60), 'out');
    wall(X1(562), Z1(13), X1(562), Z1(428), 'out');
    wall(X1(174), Z1(425), X1(484), Z1(425), 'out');
    wall(X1(534), Z1(425), X1(557), Z1(425), 'out');
    wall(X1(41), Z1(90), X1(41), Z1(217), 'out');
    wall(X1(17), Z1(330), X1(17), Z1(454), 'out');
    wall(X1(17), Z1(454), X1(121), Z1(454), 'out');
    wall(X1(217), Z1(90), X1(217), Z1(185), 'in');
    wall(X1(217), Z1(185) + DOOR, X1(217), Z1(217), 'in');
    wall(X1(335), Z1(60), X1(335), Z1(208), 'in');
    wall(X1(454), Z1(60), X1(454), Z1(175), 'in');
    wall(X1(217), Z1(208), X1(250), Z1(208), 'in');
    wall(X1(250) + DOOR, Z1(208), X1(335), Z1(208), 'in');
    wall(X1(41), Z1(217), X1(150), Z1(217), 'in');
    wall(X1(17), Z1(281), X1(292), Z1(281), 'in');
    wall(X1(338), Z1(281), X1(454), Z1(281), 'in');
    wall(X1(454), Z1(228), X1(490), Z1(228), 'in');
    rooms.push(
      { id: 'bedL', name: '左側臥室', short: '左臥', poly: rect(X1(41), X1(217), Z1(90), Z1(217)) },
      { id: 'bathW', name: '西側衛浴', short: '西衛', poly: rect(X1(41), X1(175), Z1(217), Z1(281)) },
      { id: 'bedM', name: '中間臥室', short: '中臥', poly: rect(X1(217), X1(335), Z1(60), Z1(208)) },
      { id: 'bedR', name: '右側臥室', short: '右臥', poly: rect(X1(335), X1(454), Z1(60), Z1(208)) },
      { id: 'bathP', name: '廁所', short: '廁所', poly: rect(X1(377), X1(454), Z1(208), Z1(281)) },
      { id: 'bathE', name: '東側衛浴', short: '東衛', poly: rect(X1(454), X1(557), Z1(60), Z1(228)) },
      { id: 'kit', name: '廚房', short: '廚房', poly: rect(X1(454), X1(557), Z1(228), Z1(332)) },
      { id: 'hall', name: '走道', short: '走道', poly: rect(X1(217), X1(335), Z1(208), Z1(281)) },
      { id: 'balc', name: '陽台', short: '陽台', poly: rect(X1(17), X1(130), Z1(330), Z1(454)) },
      { id: 'dine', name: '餐廳', short: '餐廳', poly: rect(X1(335), X1(454), Z1(281), Z1(425)) },
      { id: 'live', name: '客廳', short: '客廳', poly: rect(X1(130), X1(335), Z1(281), Z1(425)) },
    );
    return {
      walls: segs, rooms,
      outline: rect(X1(17), X1(562), Z1(13), Z1(454)),
      bounds: { x1: X1(17), x2: X1(562), z1: Z1(13), z2: Z1(454) },
      floorLabel: '1F',
    };
  }
  wall(X2(23), Z2(17), X2(436), Z2(17), 'out');
  wall(X2(23), Z2(17), X2(23), Z2(371), 'out');
  wall(X2(436), Z2(17), X2(436), Z2(371), 'out');
  wall(X2(23), Z2(371), X2(436), Z2(371), 'out');
  wall(X2(23), Z2(101), X2(110), Z2(101), 'in');
  wall(X2(151), Z2(101), X2(151), Z2(160), 'in');
  wall(X2(23), Z2(273), X2(115), Z2(273), 'in');
  wall(X2(151), Z2(181), X2(210), Z2(181), 'in');
  wall(X2(289), Z2(49), X2(289), Z2(200), 'in');
  wall(X2(304), Z2(259), X2(304), Z2(300), 'in');
  rooms.push(
    { id: 'balc2', name: '陽台', short: '陽台', poly: rect(X2(23), X2(151), Z2(17), Z2(101)) },
    { id: 'bedW2', name: '西側臥室', short: '西臥', poly: rect(X2(23), X2(151), Z2(101), Z2(273)) },
    { id: 'bedS2', name: '南側臥室', short: '南臥', poly: rect(X2(23), X2(151), Z2(273), Z2(371)) },
    { id: 'kit2', name: '廚房', short: '廚房', poly: rect(X2(151), X2(289), Z2(17), Z2(181)) },
    { id: 'bedE2', name: '東側臥室', short: '東臥', poly: rect(X2(289), X2(430), Z2(49), Z2(259)) },
    { id: 'bath2', name: '衛浴', short: '衛浴', poly: rect(X2(304), X2(430), Z2(259), Z2(371)) },
    { id: 'dine2', name: '餐廳', short: '餐廳', poly: rect(X2(151), X2(289), Z2(181), Z2(259)) },
    { id: 'live2', name: '客廳', short: '客廳', poly: rect(X2(151), X2(304), Z2(259), Z2(371)) },
  );
  return {
    walls: segs, rooms,
    outline: rect(X2(23), X2(436), Z2(17), Z2(371)),
    bounds: { x1: X2(23), x2: X2(436), z1: Z2(17), z2: Z2(371) },
    floorLabel: '2F',
  };
}

/** 給測試用：沿 U 梯中線從 1F 走到 2F 的世界座標取樣。 */
export function stairPath(n = 40) {
  const { x1, x2, z1, z2 } = WELL;
  const landX = x1 + LAND_D;
  const pts = [];
  const southZ = z2 - RUN_W / 2, northZ = z1 + RUN_W / 2;
  for (let i = 0; i <= n / 2; i++) {
    const t = i / (n / 2), x = x2 - .2 - t * (FLIGHT_L - .3);
    pts.push([x, stairY(x, southZ) || 0, southZ]);
  }
  pts.push([x1 + LAND_D / 2, MID_H, (z1 + z2) / 2]);
  for (let i = 0; i <= n / 2; i++) {
    const t = i / (n / 2), x = landX + .15 + t * (FLIGHT_L - .3);
    pts.push([x, stairY(x, northZ) || STORY, northZ]);
  }
  return pts;
}
