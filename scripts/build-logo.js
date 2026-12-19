// Traces scripts/logo-source.png (the attached artwork) into pixel-accurate SVGs.
//
// Method: classify every pixel of the source into {background, ink, terracotta},
// extract exact mask boundaries with marching squares (consistent ambiguous-case
// pairing), simplify each closed loop with Ramer–Douglas–Peucker (epsilon 0.75px),
// and emit even-odd paths. The result reproduces the source bitmap's geometry to
// sub-pixel accuracy — including window cutouts, handle notches and step gaps.
//
// Outputs: logo-mark.svg (transparent), logo.svg (cream tile), favicon-32.png,
// favicon-180.png, logo-512.png. Rerunnable: `node scripts/build-logo.js`.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const INK = "#141413";
const TERRA = "#cc785c";
const CREAM = "#faf9f5";
const SRC = path.join(__dirname, "logo-source.png");
const RDP_EPSILON = 0.75;

async function classify() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;
  const cls = new Uint8Array(W * H); // 0 = background, 1 = ink, 2 = terracotta
  for (let i = 0, p = 0; i < cls.length; i++, p += C) {
    const r = data[p], g = data[p + 1], b = data[p + 2], a = data[p + 3];
    if (a > 128) {
      if (r > 140 && r - g > 55 && r - b > 55) cls[i] = 2;
      else if ((r + g + b) / 3 < 110) cls[i] = 1;
    }
  }
  return { cls, W, H };
}

// Marching squares over pixel-corner grid; returns closed loops of [x, y] points.
function traceMask(cls, W, H, T) {
  const at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? cls[y * W + x] : 0);
  // segment endpoints per cell case; each crossing edge gets a stable key
  // Canonical edge keys: a physical edge shared by two cells must map to the same
  // key regardless of which side it is on (top/bottom -> H, left/right -> V).
  const key = (e, x, y) => {
    if (e === "T") return "H," + x + "," + y;
    if (e === "B") return "H," + x + "," + (y + 1);
    if (e === "L") return "V," + x + "," + y;
    return "V," + (x + 1) + "," + y; // R
  };
  const pointOf = (k) => {
    const [t, xs, ys] = k.split(",");
    const x = +xs, y = +ys;
    return t === "H" ? [x + 0.5, y] : [x, y + 0.5];
  };
  const segs = []; // [keyA, keyB]
  const adj = new Map(); // key -> [segIndex...]
  const addSeg = (a, b) => {
    const id = segs.push([a, b]) - 1;
    (adj.get(a) || adj.set(a, []).get(a)).push(id);
    (adj.get(b) || adj.set(b, []).get(b)).push(id);
  };
  for (let y = -1; y <= H; y++) {
    for (let x = -1; x <= W; x++) {
      const tl = at(x, y) === T, tr = at(x + 1, y) === T, br = at(x + 1, y + 1) === T, bl = at(x, y + 1) === T;
      const c = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
      if (c === 0 || c === 15) continue;
      const T_ = key("T", x, y), R_ = key("R", x, y), B_ = key("B", x, y), L_ = key("L", x, y);
      switch (c) {
        case 1: addSeg(L_, B_); break;
        case 2: addSeg(B_, R_); break;
        case 3: addSeg(L_, R_); break;
        case 4: addSeg(T_, R_); break;
        case 5: addSeg(T_, L_); addSeg(B_, R_); break;
        case 6: addSeg(T_, B_); break;
        case 7: addSeg(T_, L_); break;
        case 8: addSeg(T_, L_); break;
        case 9: addSeg(T_, B_); break;
        case 10: addSeg(T_, R_); addSeg(L_, B_); break;
        case 11: addSeg(T_, R_); break;
        case 12: addSeg(L_, R_); break;
        case 13: addSeg(B_, R_); break;
        case 14: addSeg(L_, B_); break;
      }
    }
  }
  // walk loops
  const used = new Array(segs.length).fill(false);
  const loops = [];
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (used[s0]) continue;
    const loop = [];
    let segId = s0;
    let entry = segs[s0][0];
    while (!used[segId]) {
      used[segId] = true;
      const [a, b] = segs[segId];
      const nextKey = a === entry ? b : a;
      loop.push(pointOf(entry));
      // advance: find other segment attached to nextKey
      const candidates = adj.get(nextKey) || [];
      let nextSeg = -1;
      for (const id of candidates) if (id !== segId && !used[id]) { nextSeg = id; break; }
      if (nextSeg === -1) {
        // closed: next would be the start segment
        loop.push(pointOf(nextKey));
        break;
      }
      segId = nextSeg;
      entry = nextKey;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

// Ramer–Douglas–Peucker on a closed loop: split at the point farthest from the
// start, simplify both chains, rejoin.
function rdp(points, eps) {
  const rdpOpen = (pts) => {
    if (pts.length < 3) return pts;
    const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let maxD = -1, idx = -1;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD <= eps) return [pts[0], pts[pts.length - 1]];
    const left = rdpOpen(pts.slice(0, idx + 1));
    const right = rdpOpen(pts.slice(idx));
    return left.slice(0, -1).concat(right);
  };
  if (points.length < 4) return points;
  let far = 1, maxD = -1;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[0][0], points[i][1] - points[0][1]);
    if (d > maxD) { maxD = d; far = i; }
  }
  const a = rdpOpen(points.slice(0, far + 1));
  const b = rdpOpen(points.slice(far).concat([points[0]]));
  return a.slice(0, -1).concat(b.slice(0, -1));
}

function loopsToPathFixed(loops) {
  const parts = [];
  for (const loop of loops) {
    const pts = rdp(loop, RDP_EPSILON);
    if (pts.length < 3) continue;
    let d = `M ${+pts[0][0].toFixed(2)} ${+pts[0][1].toFixed(2)}`;
    for (let i = 1; i < pts.length; i++) d += ` L ${+pts[i][0].toFixed(2)} ${+pts[i][1].toFixed(2)}`;
    d += " Z";
    parts.push(d);
  }
  return parts.join(" ");
}

(async () => {
  const { cls, W, H } = await classify();
  const darkLoops = traceMask(cls, W, H, 1);
  const redLoops = traceMask(cls, W, H, 2);
  const darkPath = loopsToPathFixed(darkLoops);
  const redPath = loopsToPathFixed(redLoops);
  console.log(`loops: ink=${darkLoops.length} terra=${redLoops.length} | path bytes: ink=${darkPath.length} terra=${redPath.length}`);

  const MARK = `
  <path fill="${INK}" fill-rule="evenodd" d="${darkPath}"/>
  <path fill="${TERRA}" fill-rule="evenodd" d="${redPath}"/>`;

  const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${MARK}
</svg>`;

  const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" rx="240" fill="${CREAM}"/>
  <g transform="translate(627 636) scale(0.76) translate(-627 -613)">${MARK}</g>
</svg>`;

  fs.writeFileSync(path.join(__dirname, "..", "logo-mark.svg"), markSvg);
  fs.writeFileSync(path.join(__dirname, "..", "logo.svg"), tileSvg);

  for (const [file, size] of [["favicon-32.png", 32], ["favicon-180.png", 180], ["logo-512.png", 512]]) {
    await sharp(Buffer.from(tileSvg)).resize(size, size).png().toFile(path.join(__dirname, "..", file));
    console.log("wrote", file, size);
  }

  // QA: rasterize the mark and score per-pixel agreement with the source bitmap
  const render = await sharp(Buffer.from(markSvg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let agree = 0, total = W * H;
  for (let i = 0; i < total; i++) {
    const a = cls[i];
    const alpha = render.data[i * render.info.channels + 3];
    const r = render.data[i * render.info.channels];
    const g = render.data[i * render.info.channels + 1];
    const b = render.data[i * render.info.channels + 2];
    let bClass = 0;
    if (alpha > 128) {
      if (r > 140 && r - g > 55 && r - b > 55) bClass = 2;
      else if ((r + g + b) / 3 < 110) bClass = 1;
    }
    if (a === bClass) agree++;
  }
  console.log(`pixel agreement with source: ${(100 * agree / total).toFixed(3)}%`);

  await sharp(Buffer.from(markSvg)).resize(512, 512).flatten({ background: "#ffffff" }).png().toFile("/tmp/qa-mark2.png");
  const orig = await sharp(SRC).resize(512, 512).flatten({ background: "#ffffff" }).png().toBuffer();
  const mine = await sharp("/tmp/qa-mark2.png").png().toBuffer();
  await sharp({ create: { width: 1034, height: 512, channels: 3, background: "#888888" } })
    .composite([{ input: orig, left: 0, top: 0 }, { input: mine, left: 522, top: 0 }])
    .png().toFile("/tmp/qa-side2.png");
  console.log("qa renders done");
})().catch((e) => { console.error(e); process.exit(1); });
