// Quests, medals and ranks: the story spine of Stormcoast. Twelve quests lead
// from washing up on the beach to lighting the signal fire; medals and ranks
// reward surviving longer and building more. Free Survival mode skips the
// chain and scores pure days survived.
export const QUESTS = [
  { id: 'wood5',    name: 'Gather 5 Driftwood',   hint: 'Chop trees (E near a tree)',        check: (s) => s.gathered.wood >= 5 },
  { id: 'stone3',   name: 'Gather 3 Stone',       hint: 'Mine a stone outcrop (E)',          check: (s) => s.gathered.stone >= 3 },
  { id: 'fire',     name: 'Build a Campfire',     hint: 'Press B, pick Campfire, click to place', check: (s) => s.built.campfire >= 1 },
  { id: 'fiber5',   name: 'Gather 5 Fiber',       hint: 'Pick the pale grass tufts (E)',     check: (s) => s.gathered.fiber >= 5 },
  { id: 'spear',    name: 'Craft a Spear',        hint: 'B — Spear: 2 wood + 2 stone',       check: (s) => s.crafted.spear >= 1 },
  { id: 'fish2',    name: 'Catch 2 Fish',         hint: 'Fish at a shore spot (E)',          check: (s) => s.gathered.fish >= 2 },
  { id: 'cook2',    name: 'Cook 2 Fish',          hint: 'Stand by a lit campfire, hold E',   check: (s) => s.cooked >= 2 },
  { id: 'shelter',  name: 'Build a Shelter',      hint: 'B — Shelter: 8 wood + 4 fiber',     check: (s) => s.built.shelter >= 1 },
  { id: 'night1',   name: 'Survive Night 1',      hint: 'Reach Day 2 — stay near the fire',  check: (s) => s.day >= 2 },
  { id: 'snare',    name: 'Build a Snare Trap',   hint: 'B — Snare: 2 wood + 3 fiber',       check: (s) => s.built.snare >= 1 },
  { id: 'torch',    name: 'Craft a Torch',        hint: 'B — Torch: 1 wood + 1 fiber',       check: (s) => s.crafted.torch >= 1 },
  { id: 'signal',   name: 'Light the Signal Fire', hint: 'Build it on the beach, then light it', check: (s) => s.signalLit },
];

export const MEDALS = [
  { id: 'firstlight', name: 'First Light',  desc: 'Survived your first night',   check: (s) => s.day >= 2 },
  { id: 'wolfslayer', name: 'Wolfslayer',   desc: 'Drove off 3 wolves',          check: (s) => s.wolvesSlain >= 3 },
  { id: 'builder',    name: 'Master Builder', desc: 'Built 4 structures',        check: (s) => s.builtTotal >= 4 },
  { id: 'fullbelly',  name: 'Full Belly',   desc: 'Ate 5 meals',                 check: (s) => s.mealsEaten >= 5 },
  { id: 'stormrider', name: 'Storm Rider',  desc: 'Rode out a storm',            check: (s) => s.stormsSurvived >= 1 },
  { id: 'rescued',    name: 'Rescued',      desc: 'Lit the signal fire',         check: (s) => s.signalLit },
];

export const RANKS = [
  { days: 0, name: 'Castaway' },
  { days: 2, name: 'Settler' },
  { days: 4, name: 'Keeper of the Coast' },
  { days: 7, name: 'Stormlord' },
];

export class QuestLog {
  constructor(mode) {
    this.mode = mode; // 'story' | 'free'
    this.index = 0;   // next quest in the chain
    this.done = [];
    this.medals = new Set();
    this.stats = {
      gathered: { wood: 0, stone: 0, fiber: 0, berry: 0, fish: 0 },
      built: { campfire: 0, shelter: 0, snare: 0, signal: 0 },
      crafted: { spear: 0, torch: 0, axe: 0 },
      cooked: 0, mealsEaten: 0, wolvesSlain: 0, builtTotal: 0,
      stormsSurvived: 0, day: 1, signalLit: false,
    };
    this.newlyDone = []; // quest names completed this frame, for toasts
  }

  current() { return this.mode === 'story' ? QUESTS[this.index] || null : null; }
  nextTwo() {
    if (this.mode !== 'story') return [];
    return QUESTS.slice(this.index + 1, this.index + 3);
  }
  finished() { return this.mode === 'story' && this.index >= QUESTS.length; }

  // Called every frame with live stats; completes quests in order and
  // returns the names of any quests finished this frame.
  update(liveStats) {
    Object.assign(this.stats, liveStats);
    this.newlyDone = [];
    if (this.mode !== 'story') return this.newlyDone;
    while (this.index < QUESTS.length && QUESTS[this.index].check(this.stats)) {
      this.done.push(QUESTS[this.index].name);
      this.newlyDone.push(QUESTS[this.index].name);
      this.index++;
    }
    for (const m of MEDALS) {
      if (!this.medals.has(m.id) && m.check(this.stats)) this.medals.add(m.id);
    }
    return this.newlyDone;
  }

  rankName() {
    let name = RANKS[0].name;
    for (const r of RANKS) if (this.stats.day >= r.days) name = r.name;
    return name;
  }
  score() {
    return this.stats.day * 100 + this.done.length * 50 + this.medals.size * 25 + this.stats.wolvesSlain * 10;
  }
}
