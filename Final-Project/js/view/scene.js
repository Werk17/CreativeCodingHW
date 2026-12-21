// Draws the battlefield: a long embroidered cloth with the armies sewn on top.
import { WORLD, UNITS, FIRE, TOWER } from "../model/data.js";
import { makeRandom } from "../model/battle.js";
import { WOOL as W, sew, thread, dot, drawSprite, setDetail, tower, TOWER_BOX, WALKS, HITS } from "./stitch.js";

const HEIGHT = 520, GROUND = 396, DEPTH = 46, BORDER = 468;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const CLOTHS = {
  linen: { sky: "#ecdfc2", far: "#c3bd86", near: "#8d9a4f", earth: "#a5713f", border: "#2f6488", orb: "#e0a92e", text: "#2b2130", leaf: "#6f7d38" },
  woad: { sky: "#a9cdd0", far: "#6fa3a8", near: "#447a7e", earth: "#7a7c48", border: "#8a3528", orb: "#f1e4c6", text: "#1f2c3d", leaf: "#2f6055", river: true },
  weld: { sky: "#efca66", far: "#d99a42", near: "#a8682f", earth: "#6f4f2c", border: "#3c5a3a", orb: "#b8432e", text: "#3a2117", leaf: "#b8432e" },
  madder: { sky: "#cf6a4b", far: "#9b4438", near: "#6d3036", earth: "#482a35", border: "#d39a2c", orb: "#f1c65a", text: "#fbeed0", leaf: "#3e2a3a" },
  indigo: { sky: "#2b3866", far: "#3d5188", near: "#242f57", earth: "#191d38", border: "#b8432e", orb: "#f1e4c6", text: "#f1e4c6", leaf: "#4c7a80", stars: true },
};

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d");
    this.camera = WORLD.length / 2;
    this.bits = [];
    this.fallen = [];
    this.words = [];
    this.shake = 0;
    this.weave = this.makeWeave();
  }

  // -------------------------------------------------------------------- setup

  load(level, caption) {
    this.cloth = CLOTHS[level.cloth];
    this.level = level;
    this.caption = caption;
    this.foes = level.foes;
    this.bits = []; this.fallen = []; this.words = [];
    this.collapse = null;
    this.shake = 0;
    this.pan = null;
    this.camera = WORLD.towerX + 300;
    this.paint();
  }

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.w = box.width;
    this.h = box.height;
    this.canvas.width = Math.round(box.width * this.ratio);
    this.canvas.height = Math.round(box.height * this.ratio);
    this.scale = Math.max(box.height / HEIGHT, box.width / WORLD.length);
    this.top = box.height / this.scale - HEIGHT; // negative when a very wide window crops the sky
    this.view = box.width / this.scale;
    setDetail(this.scale * this.ratio);
    if (this.cloth) this.paint();
  }

  makeWeave() {
    const t = document.createElement("canvas");
    t.width = t.height = 6;
    const c = t.getContext("2d");
    c.fillStyle = "rgba(255,250,230,.10)"; c.fillRect(0, 0, 3, 2); c.fillRect(3, 3, 3, 2);
    c.fillStyle = "rgba(30,15,30,.11)"; c.fillRect(3, 0, 1, 3); c.fillRect(0, 3, 1, 3); c.fillRect(0, 2, 3, 1); c.fillRect(3, 5, 3, 1);
    return t;
  }

  layer(width, draw) {
    const el = document.createElement("canvas"), k = Math.min(1.6, this.scale * this.ratio);
    el.width = Math.ceil(width * k);
    el.height = Math.ceil(HEIGHT * k);
    const c = el.getContext("2d");
    c.scale(k, k);
    draw(c);
    return { el, k, width };
  }

  // The cloth never changes during a battle, so it is painted once.
  paint() {
    if (!this.view) return;
    const k = this.cloth, L = WORLD.length, random = makeRandom(this.level.id.length * 77 + 5);
    const spare = Math.max(0, L - this.view);
    const farWidth = this.view + spare * 0.3 + 4, nearWidth = this.view + spare * 0.6 + 4;

    const hills = (c, width, base, rise, step, colour, hatch) => {
      let d = `M-20 ${HEIGHT}L-20 ${base}`;
      for (let x = -20; x < width + step; x += step) d += `Q${x + step / 2} ${base - rise * (0.5 + random())} ${x + step} ${base - random() * 12}`;
      patchWide(c, d + `L${width + step} ${HEIGHT}Z`, colour, hatch, width);
    };

    this.sky = this.layer(this.view + 4, (c) => {
      c.fillStyle = k.sky;
      c.fillRect(0, 0, this.view + 4, HEIGHT);
      c.strokeStyle = "rgba(255,250,230,.13)";
      c.lineWidth = 1.2;
      c.setLineDash([16, 5]);
      c.beginPath();
      for (let y = 4; y < 400; y += 5) { c.moveTo(-random() * 20, y); c.lineTo(this.view + 4, y); }
      c.stroke();
      c.setLineDash([]);
      const x = this.view * 0.8, y = Math.max(this.view < 700 ? 232 : 150, 150 - this.top);
      if (k.stars) for (let i = 0; i < 40; i++) {
        const sx = random() * this.view, sy = 90 + random() * 180;
        thread(c, `M${sx - 4} ${sy}h8M${sx} ${sy - 4}v8`, k.orb, 1.4);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, r = i % 2 ? 58 : 70;
        thread(c, `M${x + Math.cos(a) * 42} ${y + Math.sin(a) * 42}L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`, k.orb, 4);
      }
      sew(c, circle(x, y, 34), k.orb, { alpha: 0.3 });
      if (k.stars) { dot(c, x - 10, y - 6, 5, "rgba(43,33,48,.25)"); dot(c, x + 10, y + 10, 7, "rgba(43,33,48,.2)"); }
      else thread(c, `M${x - 13} ${y - 6}h7M${x + 6} ${y - 6}h7M${x - 9} ${y + 9}Q${x} ${y + 16} ${x + 9} ${y + 9}`, W.ink, 2.4);
      for (let i = 0; i < 4; i++) {
        const cx = this.view * (0.08 + i * 0.2) + random() * 40, cy = 130 + random() * 60;
        thread(c, `M${cx} ${cy}q14 -20 30 -4q16 -18 32 0q18 -10 22 8`, k.stars ? "rgba(241,228,198,.4)" : "rgba(255,252,238,.85)", 4);
      }
    });

    this.far = this.layer(farWidth, (c) => {
      hills(c, farWidth, 318, 110, 260, k.far, 0.5);
    });

    this.near = this.layer(nearWidth, (c) => {
      hills(c, nearWidth, 366, 66, 190, k.near, -0.4);
      for (let x = 60; x < nearWidth; x += 120 + random() * 170) tree(c, x, 366 - random() * 14, 0.7 + random() * 0.45, k.leaf, random);
    });

    this.ground = this.layer(L, (c) => {
      let d = `M-10 ${HEIGHT}L-10 372`;
      for (let x = -10; x < L + 60; x += 60) d += `Q${x + 30} ${372 - 8 * random()} ${x + 60} 372`;
      patchWide(c, d + `L${L + 60} ${HEIGHT}Z`, k.earth, 0, L);
      if (k.river) {
        patchWide(c, `M770 366Q800 400 760 ${BORDER}L930 ${BORDER}Q960 410 920 366Z`, W.blue, 0, L);
        for (let i = 0; i < 5; i++) thread(c, `M${786 + (i % 2) * 12} ${384 + i * 17}q12 -8 24 0t24 0t24 0t24 0`, W.sky, 2.4);
      }
      for (let i = 0; i < 70; i++) {
        const x = random() * L, y = 384 + random() * 78;
        if (k.river && x > 740 && x < 960) continue;
        if (i % 4) thread(c, `M${x} ${y}l-4 -9M${x} ${y}l0 -11M${x} ${y}l5 -8`, k.near, 1.8);
        else { thread(c, `M${x} ${y}v-9`, k.near, 1.8); dot(c, x, y - 11, 3, i % 8 ? W.weld : W.rose); }
      }
      this.frieze(c, L);
    });
  }

  // The margin the beasts climbed out of runs along the bottom of the cloth.
  frieze(c, L) {
    const k = this.cloth;
    c.imageSmoothingQuality = "high";
    c.fillStyle = k.border;
    c.fillRect(0, BORDER, L, HEIGHT - BORDER);
    c.save();
    c.beginPath(); c.rect(0, BORDER, L, HEIGHT - BORDER); c.clip();
    for (let x = 0, i = 0; x < L; x += 92, i++) {
      thread(c, `M${x} ${HEIGHT}L${x + 22} ${BORDER}M${x + 9} ${HEIGHT}L${x + 31} ${BORDER}`, i % 2 ? W.weld : W.linen, 3.5);
      drawSprite(c, this.foes[i % this.foes.length], 1, "w" + (i % WALKS), x + 62, HEIGHT - 6, 0.46, i % 2 === 0, 1, 1);
    }
    c.restore();
    thread(c, `M0 ${BORDER}H${L}`, W.ink, 4);
    c.setLineDash([9, 7]); thread(c, `M0 ${BORDER}H${L}`, W.weld, 2); c.setLineDash([]);
  }

  // ------------------------------------------------------------------- camera

  toWorld(clientX) {
    return (clientX - this.canvas.getBoundingClientRect().left) / this.scale + this.left();
  }

  left() {
    const half = this.view / 2;
    return Math.max(0, Math.min(WORLD.length - this.view, this.camera - half));
  }

  look(x, hold = 4) {
    const half = this.view / 2;
    this.camera = Math.max(half, Math.min(WORLD.length - half, x));
    this.pan = hold; // seconds before the camera follows the battle again
  }

  // ------------------------------------------------------------------- events

  scatter(x, y, colours, count, force) {
    if (calm.matches) count = Math.ceil(count / 4);
    for (let i = 0; i < count && this.bits.length < 260; i++) {
      this.bits.push({ x, y, vx: (Math.random() - 0.5) * force, vy: -Math.random() * force * 0.9, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 12, size: 4 + Math.random() * 8, life: 0.6 + Math.random() * 0.5, colour: colours[i % colours.length] });
    }
  }

  say(text, x, y, colour = null, size = 17) { this.words.push({ text, x, y, life: 1, colour, size }); }

  handle(e, battle) {
    const y = (u) => GROUND + u.depth * DEPTH;
    switch (e.type) {
      case "hurt":
        if (e.blocked) { if (Math.random() < 0.25) this.say("Blocked", e.x, y(e.unit) - 78, null, 13); }
        else if (e.amount >= 32) this.say(String(Math.round(e.amount)), e.x, y(e.unit) - 78);
        this.scatter(e.x, y(e.unit) - 34, [W.linen, W.weld], 2, 120);
        break;
      case "die":
        this.fallen.push({ unit: e.unit, life: 1 });
        this.scatter(e.x, y(e.unit) - 30, e.unit.side ? [W.madder, W.olive, W.hare] : [W.blue, W.weld, W.teal], e.unit.kind === "boss" ? 60 : 12, 230);
        if (e.unit.kind === "boss") this.shake = 14;
        break;
      case "land": if (e.kind === "siege") { this.scatter(e.x, GROUND, [this.cloth.earth, W.steel, W.linen], 14, 260); this.shake = Math.max(this.shake, 4); }
        if (e.kind === "mage") this.scatter(e.x, GROUND - 20, [W.weld, W.sky, W.linen], 10, 200);
        break;
      case "burn": this.scatter(e.x, GROUND, [W.weld, W.madder, W.linen, W.rose], 46, 420); this.shake = 11; break;
      case "charge": this.say("Charge!", e.x, y(e.unit) - 96); break;
      case "tower": if (e.amount > 40) { this.shake = Math.max(this.shake, 5); this.scatter(battle.sides[e.side].x, GROUND - 120, e.side ? [W.brown, W.olive] : [W.steel, W.blue], 12, 260); } break;
      case "boss": this.say("The Snail King!", e.unit.x - 60, 190, null, 34); this.shake = 12; this.look(e.unit.x, 2.5); break;
      case "fall": this.collapse = { side: e.side, t: 0 }; this.look(battle.sides[e.side].x, 9); this.shake = 14; break;
    }
  }

  update(dt, battle) {
    if (this.pan > 0) this.pan -= dt;
    else {
      const half = this.view / 2;
      const goal = Math.max(half, Math.min(WORLD.length - half, battle.front()));
      this.camera += (goal - this.camera) * Math.min(1, dt * 1.3);
    }
    this.shake *= Math.pow(0.01, dt);
    for (const b of this.bits) { b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt; b.life -= dt; if (b.y > GROUND + DEPTH) { b.vy *= -0.3; b.vx *= 0.6; b.y = GROUND + DEPTH; } }
    for (const w of this.words) { w.y -= 32 * dt; w.life -= dt * (w.size > 25 ? 0.45 : 1.1); }
    for (const f of this.fallen) f.life -= dt * 1.5;
    this.bits = this.bits.filter((b) => b.life > 0);
    this.words = this.words.filter((w) => w.life > 0);
    this.fallen = this.fallen.filter((f) => f.life > 0);
    if (this.collapse) {
      this.collapse.t += dt;
      if (this.collapse.t < 1.6) { this.shake = calm.matches ? 0 : 7; this.scatter(battle.sides[this.collapse.side].x + (Math.random() - 0.5) * 100, GROUND - 20, [W.steel, W.brown, W.linen], 3, 330); }
    }
  }

  // --------------------------------------------------------------------- draw

  draw(battle, blend, now, aim) {
    if (!this.view || !this.ground) return;
    const c = this.c, left = this.left(), k = this.scale * this.ratio;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.imageSmoothingQuality = "high";
    if (this.shake > 0.4 && !calm.matches) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    c.translate(0, this.top);
    this.slab(this.sky, 0);
    this.slab(this.far, left * 0.3);
    this.slab(this.near, left * 0.6);
    this.write();
    this.slab(this.ground, left);
    c.save();
    c.translate(-left, 0);

    for (const side of battle.sides) this.drawTower(side, now);
    if (battle.sides[0].hold) {
      thread(c, `M${WORLD.rally} 452V376`, W.ink, 5); thread(c, `M${WORLD.rally} 452V376`, W.weld, 2.6);
      const f = calm.matches ? 0 : Math.sin(now / 260) * 4;
      sew(c, `M${WORLD.rally} 378Q${WORLD.rally + 18} ${372 + f} ${WORLD.rally + 34} ${384 + f}Q${WORLD.rally + 18} ${388 + f} ${WORLD.rally} 398Z`, W.blue);
    }

    const cast = [...battle.units.map((u) => ({ u })), ...this.fallen.map((f) => ({ u: f.unit, gone: f.life }))].sort((a, b) => a.u.depth - b.u.depth);
    c.imageSmoothingQuality = "low"; // troops are already drawn at screen size
    for (const { u, gone } of cast) this.drawUnit(u, gone, blend);
    for (const s of battle.shots) this.drawShot(s, now);
    for (const f of battle.fires) this.drawComet(f, now);
    if (aim != null) {
      c.setLineDash([10, 7]);
      thread(c, `M${aim - FIRE.radius} 420a${FIRE.radius} 26 0 1 0 ${FIRE.radius * 2} 0a${FIRE.radius} 26 0 1 0 ${-FIRE.radius * 2} 0`, W.linen, 7);
      thread(c, `M${aim - FIRE.radius} 420a${FIRE.radius} 26 0 1 0 ${FIRE.radius * 2} 0a${FIRE.radius} 26 0 1 0 ${-FIRE.radius * 2} 0`, W.madder, 4);
      c.setLineDash([]);
    }
    for (const b of this.bits) {
      c.globalAlpha = Math.min(1, b.life * 3);
      const dx = Math.cos(b.turn) * b.size, dy = Math.sin(b.turn) * b.size;
      c.strokeStyle = b.colour; c.lineWidth = 2.6; c.lineCap = "round";
      c.beginPath(); c.moveTo(b.x - dx, b.y - dy); c.quadraticCurveTo(b.x + dy, b.y - dx, b.x + dx, b.y + dy); c.stroke();
    }
    c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    for (const w of this.words) {
      c.globalAlpha = Math.min(1, w.life * 3);
      c.font = `${w.size}px "Uncial Antiqua", Georgia, serif`;
      c.lineWidth = 5; c.strokeStyle = W.linen; c.strokeText(w.text, w.x, w.y);
      c.fillStyle = w.colour || W.ink; c.fillText(w.text, w.x, w.y);
    }
    c.globalAlpha = 1;
    c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.pattern ||= c.createPattern(this.weave, "repeat");
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  slab(layer, left) {
    this.c.drawImage(layer.el, left * layer.k, 0, this.view * layer.k, HEIGHT * layer.k, 0, 0, this.view, HEIGHT);
  }

  write() {
    const c = this.c, lines = this.view < 700 ? halves(this.caption) : [this.caption];
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = this.cloth.text;
    let size = this.big ? 62 : 34;
    c.font = `${size}px "Uncial Antiqua", Georgia, serif`;
    const widest = Math.max(...lines.map((l) => c.measureText(l).width));
    size = Math.min(size, (size * this.view * 0.92) / widest);
    c.font = `${size}px "Uncial Antiqua", Georgia, serif`;
    const y = Math.max(56, size * 0.75 + 14 - this.top);
    lines.forEach((l, i) => c.fillText(l, this.view / 2, y + i * size * 1.15));
  }

  drawTower(side, now) {
    const c = this.c, share = side.hp / side.maxHp, b = TOWER_BOX, y = GROUND + 14;
    const wear = share > 0.75 ? 0 : share > 0.5 ? 1 : share > 0.25 ? 2 : 3;
    const falling = this.collapse && this.collapse.side === side.index ? Math.min(1, this.collapse.t / 1.6) : 0;
    c.save();
    c.beginPath(); c.rect(side.x - 300, -200, 600, y + 206); c.clip();
    c.translate(side.x, y + falling * falling * 235);
    c.rotate(falling * 0.16 * side.dir);
    if (!falling) {
      const f = calm.matches ? 0 : Math.sin(now / 240) * 5, colour = side.index ? W.madder : W.weld;
      thread(c, "M0 -170V-252", W.ink, 5); thread(c, "M0 -170V-252", W.weld, 2.4);
      sew(c, side.index ? `M0 -250Q-26 ${-254 + f} -52 ${-240 + f}Q-26 ${-236 + f} 0 -226Z` : `M0 -250Q26 ${-254 + f} 52 ${-240 + f}Q26 ${-236 + f} 0 -226Z`, colour);
    }
    c.drawImage(tower(side.index, wear), -b.x, -b.y, b.w, b.h);
    if (share < 0.5 && !falling) {
      const spots = share < 0.25 ? [[-26, -160], [28, -110], [4, -186]] : [[24, -150]];
      spots.forEach(([x, fy], i) => {
        const s = calm.matches ? 1 : 1 + Math.sin(now / 90 + i * 2) * 0.16;
        sew(c, `M${x - 11} ${fy}Q${x - 14} ${fy - 16 * s} ${x} ${fy - 34 * s}Q${x + 14} ${fy - 16 * s} ${x + 11} ${fy}Z`, W.madder, { line: 1.4 });
        sew(c, `M${x - 5} ${fy}Q${x - 7} ${fy - 9 * s} ${x} ${fy - 18 * s}Q${x + 7} ${fy - 9 * s} ${x + 5} ${fy}Z`, W.weld, { line: 0 });
      });
    }
    c.restore();
  }

  drawUnit(u, gone, blend) {
    const c = this.c, x = gone == null ? u.px + (u.x - u.px) * blend : u.x, y = GROUND + u.depth * DEPTH;
    const stats = UNITS[u.kind];
    const long = Math.min(0.5, stats.every * 0.7);
    const pose = u.swing > 0 ? "h" + Math.min(HITS - 1, Math.floor((1 - u.swing / long) * HITS)) : "w" + (u.moving ? Math.floor(u.walked / (u.kind === "rider" ? 11 : 6)) % WALKS : 0);
    if (gone != null) {
      // The fallen unravel from the top down.
      drawSprite(c, u.kind, u.side, pose, x, y, 1, u.side === 1, gone);
      return;
    }
    c.fillStyle = "rgba(30,15,30,.22)";
    c.beginPath(); c.ellipse(x, y + 1, u.kind === "boss" ? 90 : u.kind === "rider" || u.kind === "siege" ? 34 : 17, u.kind === "boss" ? 12 : 5, 0, 0, Math.PI * 2); c.fill();
    const jolt = u.hurt > 0 && !calm.matches ? (u.side ? 3 : -3) : 0;
    drawSprite(c, u.kind, u.side, pose, x + jolt, y);
    if (u.hp < u.maxHp - 0.5) {
      const wide = u.kind === "boss" ? 130 : 30, high = u.kind === "boss" ? 250 : u.kind === "rider" ? 100 : 88;
      c.fillStyle = W.ink; c.fillRect(x - wide / 2 - 1.5, y - high - 1.5, wide + 3, 7);
      c.fillStyle = u.side ? W.madder : W.sky; c.fillRect(x - wide / 2, y - high, (wide * Math.max(0, u.hp)) / u.maxHp, 4);
    }
  }

  drawShot(s, now) {
    const c = this.c, t = 1 - s.left / s.time, x = s.from + (s.to - s.from) * t;
    const y0 = s.high ? GROUND - 170 : GROUND + s.depth * DEPTH - 44, y1 = GROUND + s.depth * DEPTH - 34;
    const rise = s.kind === "siege" ? 170 : s.kind === "mage" ? 24 : 30 + Math.abs(s.to - s.from) * 0.12;
    const spot = (v) => ({ x: s.from + (s.to - s.from) * v, y: y0 + (y1 - y0) * v - Math.sin(v * Math.PI) * rise });
    const p = spot(t), q = spot(Math.min(1, t + 0.03));
    if (s.kind === "siege") { dot(c, x, p.y, 10, W.ink); dot(c, x, p.y, 8, W.steel); return; }
    if (s.kind === "mage") {
      const r = 9 + Math.sin(now / 40) * 2;
      dot(c, x, p.y, r + 2, W.ink); dot(c, x, p.y, r, W.weld); dot(c, x, p.y, r * 0.5, W.linen);
      thread(c, `M${x - (s.to > s.from ? 14 : -14)} ${p.y}h${s.to > s.from ? -16 : 16}`, W.sky, 3);
      return;
    }
    const a = Math.atan2(q.y - p.y, q.x - p.x), dx = Math.cos(a) * 13, dy = Math.sin(a) * 13;
    thread(c, `M${p.x - dx} ${p.y - dy}L${p.x + dx} ${p.y + dy}`, W.linen, 5);
    thread(c, `M${p.x - dx} ${p.y - dy}L${p.x + dx} ${p.y + dy}`, W.ink, 2.4);
    dot(c, p.x - dx, p.y - dy, 3, s.side ? W.madder : W.blue);
  }

  // The tapestry's own comet, called down on a crowd.
  drawComet(f, now) {
    const c = this.c, t = 1 - f.left / FIRE.fall, way = f.side ? 1 : -1;
    const x = f.x + way * 330 * (1 - t), y = -60 + t * (GROUND + 50);
    for (let i = 0; i < 7; i++) {
      const wob = Math.sin(now / 50 + i) * 4;
      thread(c, `M${x + way * 14} ${y - 14 + i * 3}L${x + way * (90 + i * 12)} ${y - 118 + i * 14 + wob}`, i % 2 ? W.weld : W.madder, 6);
    }
    sew(c, circle(x, y, 27), W.weld); sew(c, circle(x, y, 14), W.linen, { line: 0 });
  }

  // A small strip showing the whole field.
  map(canvas, battle) {
    const c = canvas.getContext("2d"), w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
    if (!w) return;
    if (canvas.width !== Math.round(w * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, w, h);
    const f = w / WORLD.length;
    c.fillStyle = "rgba(241,228,198,.16)";
    c.fillRect(this.left() * f, 0, Math.min(w, this.view * f), h);
    c.strokeStyle = W.linen; c.lineWidth = 1.5;
    c.strokeRect(this.left() * f + 1, 1, Math.min(w, this.view * f) - 2, h - 2);
    c.fillStyle = W.sky; c.fillRect(battle.sides[0].x * f - 5, 4, 10, h - 8);
    c.fillStyle = W.rose; c.fillRect(battle.sides[1].x * f - 5, 4, 10, h - 8);
    for (const u of battle.units) { c.fillStyle = u.side ? "#f08a6c" : "#9fd6e6"; c.beginPath(); c.arc(u.x * f, 7 + u.depth * (h - 14), u.kind === "boss" ? 6 : 3, 0, 7); c.fill(); }
  }
}

function circle(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); return p; }

function halves(text) {
  const words = text.split(" ");
  if (words.length < 3) return [text];
  const n = Math.ceil(words.length / 2);
  return [words.slice(0, n).join(" "), words.slice(n).join(" ")];
}

// Like a patch, but hatched across a very wide area.
function patchWide(c, d, colour, slope, width) {
  const p = new Path2D(d);
  c.fillStyle = colour;
  c.fill(p);
  c.save();
  c.clip(p);
  c.strokeStyle = "rgba(255,248,225,.15)";
  c.lineWidth = 1.3;
  c.setLineDash([22, 5]);
  c.beginPath();
  if (slope) for (let x = -500; x < width + 500; x += 6) { c.moveTo(x, HEIGHT); c.lineTo(x + slope * 500, HEIGHT - 400); }
  else for (let y = 360; y < HEIGHT; y += 5) { c.moveTo(-(y % 27), y); c.lineTo(width, y); }
  c.stroke();
  c.restore();
  c.strokeStyle = W.ink;
  c.lineWidth = 2.4;
  c.setLineDash([8, 2]);
  c.stroke(p);
  c.setLineDash([]);
}

// Tapestry trees: a wound trunk with looping branches and big leaves.
function tree(c, x, y, s, leaf, random) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  sew(c, "M-9 6Q-3 -40 -7 -78L6 -78Q3 -40 11 6Z", W.bark);
  const arms = [[-30, -96], [28, -104], [-12, -124], [-44, -66], [42, -70], [10, -142]];
  for (const [ax, ay] of arms) thread(c, `M0 -70Q${ax * 0.2} ${ay * 0.95} ${ax} ${ay}`, W.bark, 5);
  for (const [ax, ay] of arms) sew(c, `M${ax - 17} ${ay + 5}Q${ax - 14} ${ay - 19} ${ax} ${ay - 21}Q${ax + 17} ${ay - 17} ${ax + 17} ${ay + 5}Q${ax} ${ay + 15} ${ax - 17} ${ay + 5}Z`, leaf, { hatch: random() * 3 });
  c.restore();
}
