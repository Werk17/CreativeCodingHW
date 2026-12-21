// The enemy general. It pays the same prices and obeys the same timers as you;
// levels differ in how much mana it earns and how well it answers your army.
import { UNITS, WORLD } from "./data.js";
import { TICK } from "./battle.js";

// How good the row is at beating the column.
const ANSWERS = {
  militia: { archer: 0.7, siege: 1.4, mage: 0.2, spear: 0.5 },
  shield: { archer: 2.2, militia: 0.8, spear: 0.6 },
  archer: { spear: 1.5, militia: 1.0, mage: 0.8, boss: 0.8 },
  spear: { rider: 2.8, boss: 0.6 },
  rider: { archer: 1.6, mage: 2.0, siege: 2.4 },
  siege: { shield: 0.5, archer: 0.3 },
  mage: { shield: 2.2, militia: 1.3, spear: 0.9, boss: 1.2 },
};

export class Commander {
  constructor(index, plan, random) {
    this.index = index;
    this.plan = plan; // { taste, skill, mass, wells }
    this.random = random;
    this.wait = 1.5;
    this.want = null;
  }

  step(battle) {
    this.wait -= TICK;
    if (this.wait > 0 || battle.winner >= 0) return;
    this.wait = 0.5 + this.random() * 0.5 + (1 - this.plan.skill) * 0.7;
    const me = battle.sides[this.index], foe = 1 - this.index;
    const mine = battle.units.filter((u) => u.side === this.index), theirs = battle.units.filter((u) => u.side === foe);
    const near = theirs.filter((u) => Math.abs(u.x - me.x) < 620);
    const worth = (list) => list.reduce((s, u) => s + (UNITS[u.kind].cost || 400), 0);
    const danger = worth(near) > worth(mine) * 0.9 && near.length > 0;

    // Gather an army, then send it all at once.
    const army = worth(mine);
    if (me.hold && (army >= this.plan.mass || battle.time > 240)) me.hold = false;
    else if (!me.hold && army < this.plan.mass * 0.35) me.hold = true;

    if (me.fire <= 0 && this.plan.skill > 0.3) {
      let best = null, most = 0;
      for (const u of theirs) {
        const total = worth(theirs.filter((v) => Math.abs(v.x - u.x) < 80));
        if (total > most) { most = total; best = u; }
      }
      if (most > 230 - (danger ? 90 : 0)) battle.firestorm(this.index, best.x + UNITS[best.kind].speed * (this.index ? 0.5 : -0.5));
    }

    if (!this.want || danger) this.want = this.choose(battle, me, theirs, mine, danger);
    if (!this.want) return;
    const done = this.want.work ? battle.build(this.index, this.want.work) : battle.train(this.index, this.want.kind);
    if (done) this.want = null;
  }

  choose(battle, me, theirs, mine, danger) {
    if (!danger) {
      const wells = me.works.well;
      if (wells < this.plan.wells && mine.length >= 1 + wells && this.random() < 0.4) return { work: "well" };
      if (wells >= Math.min(2, this.plan.wells) && this.plan.skill > 0.5 && this.random() < 0.12) {
        const work = this.random() < 0.5 ? "weapons" : "armour";
        if (battle.workCost(this.index, work) < Infinity) return { work };
      }
    }
    const front = mine.filter((u) => !UNITS[u.kind].ranged).length;
    let best = null, bestScore = -Infinity;
    for (const kind of me.roster) {
      if (danger && !battle.canTrain(this.index, kind)) continue;
      let score = (this.plan.taste[kind] ?? 0.6) + this.random() * 1.6;
      let answer = 0, total = 0;
      for (const u of theirs) {
        const cost = UNITS[u.kind].cost || 400;
        answer += (ANSWERS[kind][u.kind] || 0) * cost;
        total += cost;
      }
      if (total) score += (answer / total) * 2.4 * this.plan.skill;
      if (UNITS[kind].ranged && front < 2) score -= 2.5;
      if (kind === "siege") score += battle.time > 60 && !danger ? 0.8 : -2;
      if (score > bestScore) { bestScore = score; best = { kind }; }
    }
    return best;
  }
}
