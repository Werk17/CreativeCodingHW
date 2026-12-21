// Campaign progress, kept in this browser.
import { LEVELS, PERKS, PERK_MAX } from "../model/data.js";

const KEY = "defenders-v1";
const data = { crowns: {}, perks: {}, muted: false, comet: false };
try { Object.assign(data, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* private window */ }

export const progress = {
  data,
  store() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private window */ } },
  open(i) { return i === 0 || (data.crowns[LEVELS[i - 1].id] || 0) > 0; },
  finished() { return LEVELS.every((l) => data.crowns[l.id] > 0); },
  spare() {
    const earned = Object.values(data.crowns).reduce((a, b) => a + b, 0);
    return earned - Object.values(data.perks).reduce((a, b) => a + b, 0);
  },
  award(id, crowns) {
    const gain = Math.max(0, crowns - (data.crowns[id] || 0));
    data.crowns[id] = Math.max(crowns, data.crowns[id] || 0);
    this.store();
    return gain;
  },
  buy(perk) {
    if (this.spare() < 1 || (data.perks[perk] || 0) >= PERK_MAX) return false;
    data.perks[perk] = (data.perks[perk] || 0) + 1;
    this.store();
    return true;
  },
  refund() { data.perks = {}; this.store(); },
  bonus() { return Object.fromEntries(Object.keys(PERKS).map((k) => [k, (data.perks[k] || 0) * PERKS[k].gain])); },
  roster(i) { return LEVELS.slice(0, i + 1).flatMap((l) => l.unlock); },
};
