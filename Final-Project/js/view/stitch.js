// The drawn assets. Everything is a coloured patch with wool hatching and a dark
// stitched edge. Figures stand with their feet at (0, 0), face right, and are
// about 75 units tall. Each pose is drawn once and kept as an image.

export const WOOL = {
  ink: "#2b2130", linen: "#f1e4c6", blue: "#2f6488", sky: "#7fb0bd", madder: "#b8432e", rose: "#d98268",
  weld: "#e0a92e", olive: "#6f7d38", teal: "#3c7f78", brown: "#8a5a34", bark: "#5e3d2a", skin: "#ecc79c",
  steel: "#a9b0ae", hare: "#b59a78", fox: "#d2692b", frog: "#7f9a3a", mole: "#5a4a55", hog: "#7a5538", shell: "#c9843a",
};
const W = WOOL;

export function patch(c, d, colour, { hatch = 0.6, line = 1.7, alpha = 0.2, dash = [4.2, 1.1] } = {}) {
  const p = d instanceof Path2D ? d : new Path2D(d);
  c.fillStyle = colour;
  c.fill(p);
  c.save();
  c.clip(p);
  c.rotate(hatch);
  c.strokeStyle = `rgba(255,248,225,${alpha})`;
  c.lineWidth = 1;
  c.beginPath();
  for (let i = -260; i < 260; i += 3.2) { c.moveTo(-300, i); c.lineTo(300, i); }
  c.stroke();
  c.restore();
  if (!line) return;
  c.strokeStyle = W.ink;
  c.lineWidth = line;
  c.lineJoin = "round";
  c.setLineDash(dash);
  c.stroke(p);
  c.setLineDash([]);
}

function limb(c, x1, y1, x2, y2, width, colour) {
  c.lineCap = "round";
  for (const [w, k] of [[width + 2.6, W.ink], [width, colour]]) {
    c.strokeStyle = k;
    c.lineWidth = w;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
}

function thread(c, d, colour = W.ink, width = 1.6) {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = "round";
  c.stroke(new Path2D(d));
}

function dot(c, x, y, r, colour) {
  c.fillStyle = colour;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

function at(c, x, y, turn, scale, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(scale, scale);
  draw();
  c.restore();
}

// -------------------------------------------------------------------- heads

const HEADS = {
  cap(c) { face(c); patch(c, "M-9 -3Q-9 -13 1 -13Q10 -12 10 -4Q0 -7 -9 -3Z", W.madder); },
  helm(c) { face(c); patch(c, "M-9 -3L2 -20L11 -3Z", W.steel); patch(c, "M7 -4L11 -4L11 5L8 5Z", W.steel, { line: 1.2 }); },
  hood(c) { face(c); patch(c, "M9 -9Q0 -16 -8 -9Q-13 0 -11 11L-3 10Q-6 0 2 -6Q6 -8 9 -9Z", W.olive); },
  kettle(c) { face(c); patch(c, "M-7 -5Q1 -17 9 -5Z", W.weld); patch(c, "M-14 -3Q1 -9 16 -3L13 0Q1 -5 -12 0Z", W.weld, { line: 1.3 }); },
  wizard(c) {
    face(c);
    patch(c, "M-2 5Q6 9 11 4Q12 16 3 24Q-3 14 -2 5Z", W.linen);
    patch(c, "M-10 -5Q-2 -14 -9 -34Q8 -22 10 -5Z", W.blue);
    patch(c, "M-15 -3Q0 -10 16 -4L13 0Q0 -5 -13 1Z", W.blue, { line: 1.3 });
    dot(c, 1, -13, 2, W.weld); dot(c, -3, -21, 1.5, W.weld);
  },
  hare(c) {
    patch(c, "M-7 -6Q-19 -22 -13 -33Q-3 -24 -1 -8Z", W.hare);
    patch(c, "M-2 -8Q-6 -27 3 -36Q9 -23 5 -7Z", W.hare);
    patch(c, "M-9 0Q-9 -11 3 -10Q14 -7 14 1Q12 8 1 8Q-8 8 -9 0Z", W.hare);
    dot(c, 5, -3, 1.9, W.ink); dot(c, 14, 0, 2, W.rose); thread(c, "M8 4L15 7M8 3L16 4", W.ink, 1);
  },
  fox(c) {
    patch(c, "M-7 -6L-8 -20L1 -9Z", W.fox); patch(c, "M1 -8L5 -20L8 -7Z", W.fox);
    patch(c, "M-9 1Q-9 -11 3 -10Q9 -8 21 2Q12 8 1 9Q-8 9 -9 1Z", W.fox);
    patch(c, "M4 9Q12 7 21 2Q12 2 5 3Z", W.linen, { line: 1 });
    dot(c, 6, -3, 1.9, W.ink); dot(c, 21, 2, 2.2, W.ink);
  },
  hog(c) {
    patch(c, "M-9 0Q-9 -11 3 -10Q9 -8 19 2Q12 8 1 8Q-8 8 -9 0Z", W.linen);
    patch(c, "M5 -11L-2 -21L-4 -13L-14 -18L-11 -8L-21 -8L-14 -1L-21 6L-11 7L-12 14L-4 9Q-6 -4 5 -11Z", W.hog);
    dot(c, 7, -3, 1.9, W.ink); dot(c, 19, 2, 2.4, W.ink);
  },
  frog(c) {
    patch(c, "M-10 2Q-10 -9 2 -9Q14 -8 15 1Q10 9 0 9Q-9 9 -10 2Z", W.frog);
    dot(c, 7, -9, 5, W.ink); dot(c, 7, -9, 3.8, W.weld); dot(c, 8, -9, 1.7, W.ink);
    thread(c, "M1 3Q9 6 15 1");
    patch(c, "M-12 -7Q-6 -14 -14 -31Q3 -23 4 -9Z", W.mole);
    patch(c, "M-18 -5Q-6 -13 6 -9L5 -6Q-6 -8 -16 -2Z", W.mole, { line: 1.3 });
  },
  mole(c) {
    patch(c, "M-9 0Q-9 -11 3 -10Q9 -8 18 1Q12 8 1 8Q-8 8 -9 0Z", W.mole);
    dot(c, 18, 1, 3, W.rose); thread(c, "M3 -4L8 -3", W.linen, 1.6); patch(c, "M-8 -6Q1 -16 8 -7Z", W.weld);
  },
};

function face(c) {
  patch(c, "M-8 0Q-8 -10 2 -10Q10 -9 10 -2L13 2L9 4Q8 9 1 9Q-8 8 -8 0Z", W.skin);
  dot(c, 6, -1, 1.5, W.ink);
}

// ------------------------------------------------------------------ weapons

const WEAPONS = {
  sword(c) { patch(c, "M4 -2L31 -1L35 0L31 2L4 2Z", W.steel, { line: 1.3 }); limb(c, 4, -5, 4, 5, 1.6, W.weld); },
  axe(c) { limb(c, -6, 0, 24, 0, 2.2, W.brown); patch(c, "M16 0Q14 11 20 14Q29 9 27 0Z", W.steel, { line: 1.3 }); },
  spear(c) { limb(c, -26, 0, 38, 0, 2.2, W.brown); patch(c, "M37 -4L52 0L37 4Z", W.steel, { line: 1.3 }); },
  lance(c) { limb(c, -14, 0, 46, 0, 2.6, W.weld); patch(c, "M45 -4L58 0L45 4Z", W.steel, { line: 1.3 }); patch(c, "M32 0L32 13L42 6L45 0Z", W.madder, { line: 1.2 }); },
  staff(c) { limb(c, -14, 0, 26, 0, 2.4, W.brown); dot(c, 30, 0, 7, W.ink); dot(c, 30, 0, 5.6, W.weld); dot(c, 29, -1, 2, W.linen); },
};

// A walking, swinging figure. `walk` 0..1 is the stride, `hit` 0..1 the blow.
function figure(c, { head, tunic, hose = W.brown, weapon, shield, walk = 0, hit = -1, legs = true, bow = false }) {
  const stride = Math.sin(walk * Math.PI * 2) * 10, lift = Math.abs(Math.cos(walk * Math.PI * 2)) * 2;
  if (legs) {
    limb(c, -2, -24, -stride - 2, -2, 5.5, hose);
    limb(c, 3, -24, stride + 2, -2, 5.5, hose);
    limb(c, -stride - 2, -1.5, -stride + 3, -1.5, 3, W.ink);
    limb(c, stride + 2, -1.5, stride + 7, -1.5, 3, W.ink);
  }
  c.save();
  c.translate(hit >= 0 ? Math.sin(hit * Math.PI) * 5 : 0, -lift);
  patch(c, "M-8 -48L8 -48L13 -19Q0 -14 -13 -19Z", tunic);
  thread(c, "M-10 -31L11 -31", W.weld, 2.6);
  at(c, 1, -57, 0, 1, () => HEADS[head](c));
  if (bow) {
    const pull = hit >= 0 ? Math.sin(Math.min(1, hit * 1.6) * Math.PI) * 9 : 3;
    limb(c, 2, -42, 19, -42, 4.5, tunic);
    limb(c, 0, -42, 12 - pull, -40, 4.5, tunic);
    thread(c, "M19 -62Q32 -42 19 -22", W.ink, 4.4); thread(c, "M19 -62Q32 -42 19 -22", W.brown, 2.4);
    thread(c, `M19 -62L${13 - pull} -42L19 -22`, W.linen, 1.2);
    if (hit < 0.5) thread(c, `M${13 - pull} -42L36 -42`, W.ink, 1.8);
  } else {
    const thrust = weapon === "spear" || weapon === "lance";
    const swing = hit < 0 ? (thrust ? -0.12 : -0.9) : thrust ? 0 : hit < 0.45 ? -0.9 - hit * 3 : -2.2 + (hit - 0.45) * 5.6;
    const push = thrust && hit >= 0 ? Math.sin(hit * Math.PI) * 15 : 0;
    const hx = 2 + (thrust ? 11 + push : Math.cos(swing * 0.7) * 14), hy = -42 + (thrust ? 8 : Math.sin(swing * 0.7) * 14);
    at(c, hx, hy, thrust ? swing : swing * 0.95, 1, () => WEAPONS[weapon](c));
    limb(c, 2, -43, hx, hy, 4.5, tunic);
    dot(c, hx, hy, 3.4, W.skin);
  }
  if (shield) {
    patch(c, "M4 -50Q16 -55 27 -50Q28 -28 15 -11Q3 -28 4 -50Z", shield);
    thread(c, "M15 -51L15 -15M6 -38L26 -38", W.weld, 2.6);
  }
  c.restore();
}

function legsOf(c, walk, spots, y, colour, width = 5.5) {
  spots.forEach((x, i) => {
    const s = Math.sin((walk + (i % 2 ? 0.5 : 0) + (i > 1 ? 0.15 : 0)) * Math.PI * 2) * 11;
    limb(c, x, y, x + s * 0.5, y / 2, width, colour);
    limb(c, x + s * 0.5, y / 2, x + s, -2, width - 1.5, colour);
  });
}

function horse(c, walk, hit) {
  const bob = Math.sin(walk * Math.PI * 4) * 2;
  legsOf(c, walk, [-20, 16, -15, 21], -24, W.brown);
  c.save(); c.translate(0, bob);
  thread(c, "M-27 -36Q-42 -34 -39 -14", W.ink, 7); thread(c, "M-27 -36Q-42 -34 -39 -14", W.weld, 4.5);
  patch(c, "M-28 -30Q-28 -42 -12 -41L12 -41Q20 -44 26 -60Q31 -70 40 -66L54 -54Q55 -47 47 -48L38 -52Q36 -34 26 -24Q8 -17 -14 -21Q-27 -21 -28 -30Z", W.bark);
  patch(c, "M33 -66L34 -76L40 -67Z", W.bark);
  dot(c, 41, -59, 1.7, W.linen); thread(c, "M47 -50L30 -44L6 -46", W.weld, 1.8);
  patch(c, "M-16 -42L12 -42L16 -17L-20 -17Z", W.blue); thread(c, "M-18 -22L15 -22", W.weld, 2.6);
  at(c, -3, -18, 0, 0.92, () => figure(c, { head: "helm", tunic: W.madder, weapon: "lance", shield: W.blue, hit, legs: false }));
  c.restore();
}

function boar(c, walk, hit) {
  const bob = Math.sin(walk * Math.PI * 4) * 2;
  legsOf(c, walk, [-20, 14, -14, 20], -20, W.bark, 6.5);
  c.save(); c.translate(0, bob);
  thread(c, "M-30 -34Q-40 -38 -36 -46", W.ink, 2.4);
  patch(c, "M-31 -28Q-32 -50 -8 -50Q12 -54 26 -44L50 -27Q53 -18 44 -17L28 -16Q8 -10 -16 -14Q-30 -15 -31 -28Z", W.mole);
  thread(c, "M-22 -48L-26 -56M-14 -50L-17 -59M-6 -50L-8 -60M4 -51L3 -60M14 -50L15 -58", W.ink, 2.6);
  patch(c, "M36 -22Q46 -22 45 -36Q50 -24 42 -17Z", W.linen, { line: 1.2 });
  dot(c, 32, -34, 2, W.weld); dot(c, 50, -23, 2.6, W.rose);
  patch(c, "M-18 -50L6 -51L9 -26L-20 -26Z", W.madder); thread(c, "M-19 -31L8 -31", W.weld, 2.6);
  at(c, -6, -26, 0, 0.88, () => figure(c, { head: "hare", tunic: W.olive, weapon: "lance", hit, legs: false }));
  c.restore();
}

function snail(c, walk, hit, king) {
  const s = Math.sin(walk * Math.PI * 2) * 2, lunge = hit >= 0 ? Math.sin(hit * Math.PI) * 9 : 0;
  c.save(); c.translate(lunge * 0.6, 0);
  patch(c, `M${-36 - s} 0Q-22 -12 -6 -12L12 -14Q17 -26 18 -42Q27 -50 35 -42Q38 -20 ${33 + s} 0Z`, W.sky);
  thread(c, "M23 -45L20 -61M31 -45L35 -60", W.ink, 3.2);
  dot(c, 20, -62, 3.6, W.ink); dot(c, 35, -61, 3.6, W.ink); dot(c, 21, -62, 1.5, W.linen); dot(c, 36, -61, 1.5, W.linen);
  thread(c, "M28 -30Q33 -29 36 -32");
  patch(c, "M-32 -26A24 24 0 1 1 16 -26A24 24 0 0 1 -32 -26Z", W.shell);
  thread(c, "M-8 -26Q-3 -32 1 -26Q2 -17 -8 -16Q-20 -17 -20 -28Q-18 -41 -5 -41Q10 -39 10 -25", W.ink, 2.4);
  if (king) {
    patch(c, "M-24 -48L-24 -76L-18 -76L-18 -71L-12 -71L-12 -76L-5 -76L-5 -71L1 -71L1 -76L7 -76L7 -48Q-8 -54 -24 -48Z", W.steel);
    patch(c, "M-12 -52L-12 -61Q-8 -66 -4 -61L-4 -52Z", W.ink, { line: 0 });
    thread(c, "M-8 -76L-8 -94", W.ink, 2); patch(c, "M-8 -94L10 -89L-8 -83Z", W.madder, { line: 1.2 });
    patch(c, "M17 -45L16 -57L22 -51L27 -59L32 -51L38 -57L37 -45Z", W.weld, { line: 1.4 });
  } else patch(c, "M17 -43L27 -58L37 -43Z", W.steel);
  const a = hit < 0 ? -0.7 : hit < 0.45 ? -0.7 - hit * 2.6 : -1.9 + (hit - 0.45) * 4.6;
  at(c, 32, -24, a, king ? 0.8 : 0.9, () => WEAPONS.axe(c));
  c.restore();
}

function engine(c, walk, hit, crew) {
  at(c, -36, 0, 0, 0.86, () => figure(c, crew === "mole" ? { head: "mole", tunic: W.olive, weapon: "axe", walk } : { head: "cap", tunic: W.teal, weapon: "axe", walk }));
  const throwing = hit >= 0 && hit > 0.4;
  const arm = hit < 0 ? 0.35 : hit < 0.4 ? 0.35 : Math.max(-1.5, 0.35 - (hit - 0.4) * 7);
  at(c, 6, -34, arm, 1, () => {
    limb(c, 14, 0, -38, 0, 4.4, W.weld);
    patch(c, "M-48 -7Q-41 5 -33 -5L-34 5Q-42 11 -49 3Z", W.bark);
    if (!throwing) { dot(c, -41, -6, 6.5, W.ink); dot(c, -41, -6, 5.2, W.steel); }
  });
  patch(c, "M-24 -14L34 -14L34 -7L-24 -7Z", W.brown);
  limb(c, -12, -12, 6, -38, 4.4, W.brown); limb(c, 26, -12, 6, -38, 4.4, W.brown);
  for (const x of [-16, 26]) at(c, x, -9, walk * Math.PI * 2, 1, () => {
    patch(c, "M-10 0A10 10 0 1 1 10 0A10 10 0 0 1 -10 0Z", W.weld);
    thread(c, "M-8 0L8 0M0 -8L0 8", W.ink, 2);
  });
}

const CAST = {
  militia: [
    (c, w, h) => figure(c, { head: "cap", tunic: W.weld, hose: W.madder, weapon: "axe", walk: w, hit: h }),
    (c, w, h) => figure(c, { head: "hare", tunic: W.madder, hose: W.hare, weapon: "sword", walk: w, hit: h }),
  ],
  shield: [
    (c, w, h) => figure(c, { head: "helm", tunic: W.teal, weapon: "sword", shield: W.blue, walk: w, hit: h }),
    (c, w, h) => snail(c, w, h, false),
  ],
  archer: [
    (c, w, h) => figure(c, { head: "hood", tunic: W.teal, bow: true, walk: w, hit: h }),
    (c, w, h) => figure(c, { head: "fox", tunic: W.mole, hose: W.fox, bow: true, walk: w, hit: h }),
  ],
  spear: [
    (c, w, h) => figure(c, { head: "kettle", tunic: W.blue, hose: W.olive, weapon: "spear", walk: w, hit: h }),
    (c, w, h) => figure(c, { head: "hog", tunic: W.rose, hose: W.hog, weapon: "spear", walk: w, hit: h }),
  ],
  rider: [horse, boar],
  siege: [(c, w, h) => engine(c, w, h, "cap"), (c, w, h) => engine(c, w, h, "mole")],
  mage: [
    (c, w, h) => figure(c, { head: "wizard", tunic: W.blue, weapon: "staff", walk: w, hit: h }),
    (c, w, h) => figure(c, { head: "frog", tunic: W.mole, hose: W.frog, weapon: "staff", walk: w, hit: h }),
  ],
  boss: [null, (c, w, h) => c.scale(2.5, 2.5) || snail(c, w, h, true)],
};

// ------------------------------------------------------------- cached images

const FINE = 2; // image pixels per unit, for towers and portraits
let detail = FINE; // the same for troops, matched to the screen so they draw 1:1
export const WALKS = 8, HITS = 7;
const images = new Map();

export function setDetail(k) {
  k = Math.min(3, Math.max(0.5, Math.round(k * 20) / 20));
  if (k === detail) return;
  detail = k;
  images.clear();
}

function box(kind) { return kind === "boss" ? { w: 330, h: 290, x: 150, y: 270 } : { w: 170, h: 134, x: 78, y: 118 }; }

// `pose` is "w0".."w7" for walking or "h0".."h6" for a blow.
export function sprite(kind, side, pose, fine = detail) {
  const key = kind + side + pose + "@" + fine;
  let img = images.get(key);
  if (img) return img;
  const b = box(kind), n = Number(pose.slice(1));
  const flat = document.createElement("canvas");
  flat.width = b.w * fine;
  flat.height = b.h * fine;
  const c = flat.getContext("2d");
  c.scale(fine, fine);
  c.translate(b.x, b.y);
  CAST[kind][side](c, pose[0] === "w" ? n / WALKS : 0, pose[0] === "h" ? n / (HITS - 1) : -1);
  img = document.createElement("canvas");
  img.width = flat.width;
  img.height = flat.height;
  const o = img.getContext("2d");
  // A pale border, as if the figure was cut out and sewn on. It keeps every
  // figure readable on every colour of cloth.
  const mask = document.createElement("canvas");
  mask.width = flat.width;
  mask.height = flat.height;
  const m = mask.getContext("2d");
  m.drawImage(flat, 0, 0);
  m.globalCompositeOperation = "source-in";
  m.fillStyle = W.linen;
  m.fillRect(0, 0, mask.width, mask.height);
  for (let i = 0; i < 12; i++) o.drawImage(mask, Math.cos(i * 0.5236) * 3.6, Math.sin(i * 0.5236) * 3.6);
  o.drawImage(flat, 0, 0);
  images.set(key, img);
  return img;
}

export function drawSprite(c, kind, side, pose, x, y, scale = 1, flip = side === 1, keep = 1, fine = detail) {
  const img = sprite(kind, side, pose, fine), b = box(kind);
  c.save();
  c.translate(x, y);
  c.scale(flip ? -scale : scale, scale);
  const top = Math.floor(img.height * (1 - keep));
  if (keep > 0) c.drawImage(img, 0, top, img.width, img.height - top, -b.x, -b.y + top / fine, b.w, b.h - top / fine);
  c.restore();
}

// A still picture for buttons and cards, returned as a canvas element.
export function portrait(kind, side, size = 64) {
  const el = document.createElement("canvas"), k = 2;
  el.width = el.height = size * k;
  el.setAttribute("aria-hidden", "true");
  const c = el.getContext("2d"), wide = ["rider", "siege"].includes(kind) || (kind === "shield" && side === 1);
  const scale = kind === "boss" ? size / 300 : size / (wide ? 116 : 106);
  c.scale(k, k);
  drawSprite(c, kind, side, "w1", size * (wide ? 0.47 : 0.44), size * 0.93, scale, false, 1, FINE);
  return el;
}

// ------------------------------------------------------------------- towers

const towers = new Map();
export const TOWER_BOX = { w: 220, h: 300, x: 110, y: 280 };

// `wear` runs from 0 (whole) to 3 (nearly down).
export function tower(side, wear) {
  const key = side + "/" + wear;
  if (towers.has(key)) return towers.get(key);
  const el = document.createElement("canvas"), b = TOWER_BOX;
  el.width = b.w * FINE;
  el.height = b.h * FINE;
  const c = el.getContext("2d");
  c.scale(FINE, FINE);
  c.translate(b.x, b.y);
  (side ? stump : keep)(c, wear);
  if (wear > 0) thread(c, "M-20 -150L-8 -128L-18 -112L-4 -92", W.ink, 3);
  if (wear > 1) { thread(c, "M30 -170L20 -146L34 -126L22 -104L30 -84", W.ink, 3.4); thread(c, "M-38 -70L-24 -58L-32 -40", W.ink, 3); }
  if (wear > 2) patch(c, "M-46 -138L-30 -150L-14 -136L-20 -116L-40 -112Z", W.ink, { line: 0, alpha: 0.05 });
  towers.set(key, el);
  return el;
}

function keep(c, wear) {
  patch(c, "M-92 4Q-70 -26 -50 -26L50 -26Q74 -24 96 4Z", W.olive);
  patch(c, "M-50 -20L-44 -168L44 -168L50 -20Z", W.steel, { hatch: 0 });
  for (let row = 0; row < 7; row++) thread(c, `M${-45 + (row % 2) * 9} ${-40 - row * 19}h14m10 0h20m9 0h13`, "rgba(43,33,48,.4)", 1.6);
  const battlements = [
    "M-54 -166L-54 -198L-38 -198L-38 -184L-22 -184L-22 -198L-8 -198L-8 -184L8 -184L8 -198L22 -198L22 -184L38 -184L38 -198L54 -198L54 -166Z",
    "M-54 -166L-54 -198L-38 -198L-38 -184L-22 -184L-22 -198L-8 -198L-8 -184L8 -184L8 -198L22 -198L24 -178L40 -182L42 -174L54 -172L54 -166Z",
    "M-54 -166L-54 -180L-40 -176L-36 -184L-22 -184L-22 -198L-8 -198L-8 -184L6 -180L20 -172L40 -176L54 -166Z",
    "M-54 -166L-46 -174L-30 -170L-20 -178L-6 -172L12 -176L26 -168L44 -170L54 -166Z",
  ];
  patch(c, battlements[wear], W.blue);
  patch(c, "M-16 -20L-16 -58Q0 -78 16 -58L16 -20Z", W.bark);
  thread(c, "M-8 -22L-8 -64M0 -22L0 -68M8 -22L8 -64M-15 -44L15 -44", W.weld, 1.8);
  for (const [x, y] of [[-22, -118], [22, -118], [0, -146]]) patch(c, `M${x - 6} ${y}L${x - 6} ${y - 14}Q${x} ${y - 23} ${x + 6} ${y - 14}L${x + 6} ${y}Z`, W.ink, { line: 0, alpha: 0.05 });
  patch(c, "M-13 -84L13 -84L13 -104L-13 -104Z", W.madder); dot(c, 0, -94, 5, W.weld);
}

function stump(c, wear) {
  patch(c, "M-98 4Q-62 -16 -56 -50L56 -50Q64 -16 96 4Q50 -8 34 2Q0 -10 -34 2Q-54 -8 -98 4Z", W.bark);
  patch(c, "M-56 -44Q-42 -110 -50 -172L50 -172Q42 -110 56 -44Q0 -34 -56 -44Z", W.brown, { hatch: 1.5 });
  thread(c, "M-36 -60Q-28 -110 -34 -160M34 -64Q26 -112 32 -164M-8 -120Q-4 -146 -10 -164", "rgba(43,33,48,.5)", 2);
  const crown = [
    "M-58 -168L-66 -206L-44 -186L-34 -216L-18 -188L-2 -222L14 -188L32 -214L42 -186L66 -204L58 -168Z",
    "M-58 -168L-66 -206L-44 -186L-34 -216L-18 -188L-2 -222L14 -188L24 -182L42 -178L58 -168Z",
    "M-58 -168L-56 -182L-44 -178L-34 -184L-18 -188L-2 -222L14 -188L24 -178L42 -174L58 -168Z",
    "M-58 -168L-46 -178L-30 -172L-16 -182L0 -172L18 -180L34 -170L58 -168Z",
  ];
  patch(c, crown[wear], W.olive);
  patch(c, "M-19 -38Q-24 -80 0 -84Q24 -80 19 -38Q0 -34 -19 -38Z", W.ink, { line: 1.7, alpha: 0.05 });
  dot(c, -6, -62, 3, W.weld); dot(c, 7, -62, 3, W.weld);
  for (const [x, y] of [[-24, -122], [22, -132]]) { dot(c, x, y, 11, W.weld); dot(c, x, y, 8.5, W.ink); }
  patch(c, "M44 -104Q60 -122 74 -102Z", W.madder); patch(c, "M54 -102L64 -102L62 -90L55 -90Z", W.linen); dot(c, 56, -107, 2, W.linen); dot(c, 64, -106, 2, W.linen);
  patch(c, "M-78 -84Q-64 -98 -46 -84Z", W.madder); patch(c, "M-66 -84L-58 -84L-59 -73L-65 -73Z", W.linen);
}

export { patch as sew, thread, dot };
