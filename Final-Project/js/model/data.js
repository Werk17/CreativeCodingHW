// Every number that shapes a battle lives here.

export const WORLD = { length: 1700, towerX: 95, towerHalf: 52, rally: 500 };

/*
 * Both armies use the same units with the same stats; only the looks differ.
 * `against` multiplies damage by the target's kind. `passes` lists kinds a unit
 * rides straight past instead of stopping to fight.
 */
export const UNITS = {
  militia: { name: "Militia", foe: "Hare", cost: 40, wait: 1.2, hp: 95, damage: 13, every: 0.8, range: 26, speed: 56, tip: "Cheap and quick to train. Good in numbers.", against: { tower: 0.9 } },
  shield: { name: "Shieldbearer", foe: "Snail", cost: 70, wait: 2.5, hp: 285, damage: 11, every: 1.0, range: 26, speed: 44, tip: "Arrows bounce off. Weak to magic.", against: { tower: 0.8 } },
  archer: { name: "Archer", foe: "Fox", cost: 65, wait: 2.2, hp: 58, damage: 15, every: 1.15, range: 235, speed: 50, ranged: true, tip: "Shoots from behind the line. Riders run them down.", against: { shield: 0.3, militia: 1.15, spear: 1.25, tower: 0.45, siege: 0.6 } },
  spear: { name: "Spearman", foe: "Hedgehog", cost: 70, wait: 2.2, hp: 145, damage: 17, every: 1.0, range: 50, speed: 50, tip: "The only foot soldier that stops riders.", against: { rider: 2.8, tower: 0.7 } },
  rider: { name: "Knight", foe: "Boar rider", cost: 125, wait: 4, hp: 230, damage: 24, every: 0.9, range: 34, speed: 118, passes: ["militia", "shield"], tip: "Gallops past militia and shields to reach archers.", against: { archer: 2.2, mage: 2.2, siege: 1.8, tower: 0.4 } },
  siege: { name: "Catapult", foe: "Mole engine", cost: 170, wait: 7, hp: 170, damage: 26, every: 3.2, range: 330, speed: 27, ranged: true, splash: 45, tip: "Slow and fragile, but it breaks towers.", against: { tower: 4.2, militia: 0.4, shield: 0.4, spear: 0.4, archer: 0.4, mage: 0.4, siege: 0.8, rider: 0.2, boss: 1.5 } },
  mage: { name: "Mage", foe: "Frog witch", cost: 150, wait: 5, hp: 75, damage: 15, every: 1.7, range: 190, speed: 44, ranged: true, splash: 50, tip: "Magic hits a whole crowd and melts shields.", against: { shield: 2.2, tower: 0.7, boss: 1.6 } },
  boss: { name: "Snail King", foe: "Snail King", cost: 0, wait: 0, hp: 2600, damage: 55, every: 1.9, range: 60, speed: 17, splash: 60, tip: "", against: { tower: 1.6 } },
};
export const TRAINABLE = ["militia", "shield", "archer", "spear", "rider", "siege", "mage"];

export const ECONOMY = { start: 90, income: 9, wellGain: 3.5, bounty: 0.2, maxArmy: 32 };

// Bought during a battle, and gone when it ends.
export const WORKS = {
  well: { name: "Mana well", costs: [90, 140, 200, 270, 350], tip: "+3.5 mana a second" },
  weapons: { name: "Weapons", costs: [120, 190, 280], tip: "+15% damage", gain: 0.15 },
  armour: { name: "Armour", costs: [120, 190, 280], tip: "+15% health", gain: 0.15 },
};

export const TOWER = { hp: 1100, damage: 13, every: 0.9, range: 270 };
export const FIRE = { wait: 38, first: 15, damage: 85, radius: 95, fall: 0.7 };
export const LATE = 270; // seconds until towers start to weaken, so no battle drags on

// Bought with crowns between battles, and kept.
export const PERKS = {
  walls: { name: "Thicker walls", tip: "+12% tower health", gain: 0.12 },
  purse: { name: "Full purse", tip: "+30 starting mana", gain: 30 },
  steel: { name: "Better steel", tip: "+5% troop damage", gain: 0.05 },
  drill: { name: "Hard drill", tip: "+5% troop health", gain: 0.05 },
  fire: { name: "Brighter comet", tip: "+15% comet damage, 3s sooner", gain: 0.15 },
};
export const PERK_MAX = 3;

/*
 * `income` scales the enemy's mana. `mass` is how much army value it gathers
 * before it charges. `skill` is how well it answers what you send.
 */
export const LEVELS = [
  { id: "meadow", name: "Hare Meadow", brief: "Hares are cheap and come in crowds. Meet them with militia in front and archers behind. Shields shrug off their archers.", caption: "Here the hares come out of the margin", unlock: ["militia", "archer", "shield"], foes: ["militia", "archer"], taste: { militia: 3, archer: 1 }, income: 0.56, wells: 1, mass: 120, skill: 0.2, par: 130, cloth: "linen" },
  { id: "ford", name: "Boar Ford", brief: "Boars gallop straight past militia and shields to reach your archers. Spearmen stop them dead.", caption: "Here the boars cross the water", unlock: ["spear"], foes: ["militia", "archer", "rider"], taste: { rider: 3, militia: 1.5, archer: 1 }, income: 0.7, wells: 2, mass: 200, skill: 0.4, par: 170, cloth: "woad" },
  { id: "orchard", name: "Fox Orchard", brief: "Snails soak up arrows while foxes shoot over them. Your knights ride past the snails to get at the foxes.", caption: "Here the foxes shoot from behind their snails", unlock: ["rider"], foes: ["militia", "shield", "archer", "spear"], taste: { archer: 2.5, shield: 2.5, spear: 0.5 }, income: 0.8, wells: 3, mass: 300, skill: 0.6, par: 230, cloth: "weld" },
  { id: "warren", name: "Mole Warren", brief: "Their engines outrange everything and crack towers. Send knights before they get close.", caption: "Here the moles bring their engines", unlock: ["siege"], foes: ["militia", "shield", "archer", "spear", "rider", "siege"], taste: { siege: 2, shield: 1.5, spear: 1 }, income: 0.88, wells: 4, mass: 380, skill: 0.8, par: 310, cloth: "madder" },
  { id: "throne", name: "The Snail King", brief: "Frog witches burn whole crowds. When their tower cracks, the King comes out: mages and catapults hurt him most.", caption: "Here the Snail King rides to war", unlock: ["mage"], foes: ["militia", "shield", "archer", "spear", "rider", "siege", "mage"], taste: { mage: 1.2, shield: 1.2 }, income: 0.92, wells: 5, mass: 420, skill: 1, par: 380, cloth: "indigo", boss: 0.55 },
];

export const SKIRMISH = { id: "skirmish", name: "Skirmish", brief: "Every troop, both sides, equal terms.", caption: "Here they fight for no reason at all", unlock: [], foes: TRAINABLE, taste: {}, income: 1, wells: 5, mass: 350, skill: 1, par: 320, cloth: "woad" };
