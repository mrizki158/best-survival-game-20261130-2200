// Staged scenes for the entry's screenshots. Each scene arranges the live
// game — the same island, the same systems — into a moment worth judging:
// a camp at work, a night hunt, the craft bench, a storm on the beach. The
// simulation is frozen afterwards, so the frame is identical on every capture.
// These are renders of the game's own code, not composites.
import { Wolf } from './creatures.js';
import { RECIPES } from './crafting.js';
import { makeRng } from './rng.js';

function stockInventory(game, items) {
  for (const [k, v] of Object.entries(items)) game.player.inv[k] = v;
}
function setQuestProgress(game, stats) {
  Object.assign(game.quests.stats, stats);
  game.quests.update({ ...game.quests.stats, day: game.world.day });
}
function addCamp(game, px, py) {
  const w = game.world;
  w.buildings.push({ kind: 'campfire', x: px - 110, y: py - 70, lit: true, hp: 100 });
  w.buildings.push({ kind: 'shelter', x: px + 120, y: py - 90, lit: false, hp: 100 });
  w.buildings.push({ kind: 'snare', x: px + 150, y: py + 70, lit: false, hp: 100, caught: false });
}
function addWolf(game, x, y, state) {
  const wolf = new Wolf(x, y, makeRng(42));
  wolf.state = state;
  const p = game.player;
  const d = Math.hypot(p.x - x, p.y - y) || 1;
  wolf.dirX = (p.x - x) / d; wolf.dirY = (p.y - y) / d;
  game.creatures.wolves.push(wolf);
  return wolf;
}

export function stageShot(game, name) {
  const p = game.player;
  const w = game.world;
  const c = game.creatures;
  c.wolves = [];
  if (name === 'cover') {
    // Late morning, Day 2: the camp is built, the stores are full, two wolves
    // stalk the tree line, and the player is mid-chop on a driftwood tree.
    w.time = 0.3; w.day = 2;
    p.x = 1280; p.y = 880; p.dirX = 1; p.dirY = 0.3;
    p.hp = 92; p.hunger = 78; p.warmth = 96;
    p.hasSpear = true; p.hasTorch = true;
    stockInventory(game, { wood: 12, stone: 8, fiber: 6, berry: 4, fish: 3, cooked: 2, meat: 0 });
    addCamp(game, p.x, p.y);
    addWolf(game, 1580, 800, 'stalk');
    addWolf(game, 1500, 1050, 'stalk');
    // A driftwood tree off to the player's left, so the gather ring reads
    // without the canopy hiding the player.
    const tree = w.nearestNode(p.x - 130, p.y - 50, 300, 'tree');
    if (tree) { p.gatherTarget = tree; p.gatherProgress = 0.6; p.gatherNeed = 1.1; p.dirX = -0.8; p.dirY = -0.3; }
    setQuestProgress(game, {
      gathered: { wood: 12, stone: 8, fiber: 6, berry: 4, fish: 3 },
      built: { campfire: 1, shelter: 1, snare: 1, signal: 0 },
      crafted: { spear: 1, torch: 1, axe: 0 },
      cooked: 2, mealsEaten: 2, wolvesSlain: 1, builtTotal: 3, stormsSurvived: 0, day: 2, signalLit: false,
    });
    game.addFloat(p.x - 40, p.y - 60, '+2 Driftwood', '#ffe08a');
    game.contextLabel = 'E — Chopping Driftwood Tree';
  } else if (name === 'night') {
    // Midnight, Day 2: torch in hand, campfire burning, three wolves closing
    // in — one already charging. The HUD shows the night is dangerous.
    w.time = 0.78; w.day = 2;
    p.x = 1280; p.y = 880; p.dirX = 1; p.dirY = 0.2;
    p.hp = 74; p.hunger = 55; p.warmth = 88;
    p.hasSpear = true; p.hasTorch = true;
    stockInventory(game, { wood: 6, stone: 4, fiber: 3, berry: 2, fish: 1, cooked: 1, meat: 1 });
    addCamp(game, p.x, p.y);
    // Wolves inside the firelight, so the threat reads at night.
    addWolf(game, 1410, 850, 'chase');
    addWolf(game, 1540, 1000, 'stalk');
    addWolf(game, 1120, 1030, 'stalk');
    setQuestProgress(game, {
      gathered: { wood: 10, stone: 6, fiber: 5, berry: 3, fish: 2 },
      built: { campfire: 1, shelter: 1, snare: 1, signal: 0 },
      crafted: { spear: 1, torch: 1, axe: 0 },
      cooked: 2, mealsEaten: 3, wolvesSlain: 2, builtTotal: 3, stormsSurvived: 0, day: 2, signalLit: false,
    });
    game.addToast('☾ NIGHT — wolves hunt');
    game.contextLabel = 'A wolf is charging — click to swing your spear!';
  } else if (name === 'craft') {
    // Day 1 afternoon: the craft panel is open on the Shelter recipe, the
    // ghost preview follows the mouse, and the player is gathering fiber.
    w.time = 0.35; w.day = 1;
    p.x = 1280; p.y = 880; p.dirX = 0; p.dirY = 1;
    p.hp = 100; p.hunger = 88; p.warmth = 100;
    p.hasSpear = false; p.hasTorch = false;
    stockInventory(game, { wood: 9, stone: 6, fiber: 5, berry: 3, fish: 0, cooked: 0, meat: 0 });
    w.buildings.push({ kind: 'campfire', x: p.x - 130, y: p.y - 60, lit: true, hp: 100 });
    game.crafting.open = true;
    game.crafting.selected = RECIPES.find((r) => r.id === 'shelter');
    const tuft = w.nearestNode(p.x, p.y - 60, 400, 'tuft');
    if (tuft) { p.gatherTarget = tuft; p.gatherProgress = 0.45; p.gatherNeed = 0.7; }
    // Ghost preview on clear ground: try offsets until placement is legal.
    const ghostSpots = [[130, 60], [110, -90], [-140, 40], [150, -30], [-120, -80]];
    for (const [dx, dy] of ghostSpots) {
      if (game.crafting.placementOk(p.x + dx, p.y + dy)) {
        game.input.mouseWorldX = p.x + dx;
        game.input.mouseWorldY = p.y + dy;
        break;
      }
    }
    game.input.mouseX = game.input.mouseWorldX - game.camera.x;
    game.input.mouseY = game.input.mouseWorldY - game.camera.y;
    setQuestProgress(game, {
      gathered: { wood: 9, stone: 6, fiber: 5, berry: 3, fish: 0 },
      built: { campfire: 1, shelter: 0, snare: 0, signal: 0 },
      crafted: { spear: 0, torch: 0, axe: 0 },
      cooked: 0, mealsEaten: 0, wolvesSlain: 0, builtTotal: 1, stormsSurvived: 0, day: 1, signalLit: false,
    });
    game.contextLabel = 'E — Gathering Fiber Grass';
  } else if (name === 'storm') {
    // Dusk, Day 4: a storm lashes the beach, the signal fire stands ready
    // beside the surf, and the quest chain is one step from rescue.
    w.time = 0.45; w.day = 4;
    w.storm = { t: 6, duration: 30, strength: 0.9 };
    w.lightning = 0.18;
    p.x = 1280; p.y = 880; p.dirX = -0.6; p.dirY = -0.8;
    p.hp = 81; p.hunger = 47; p.warmth = 62;
    p.hasSpear = true; p.hasTorch = true; p.hasAxe = true;
    stockInventory(game, { wood: 14, stone: 7, fiber: 5, berry: 2, fish: 2, cooked: 3, meat: 1 });
    // The signal pyre stands right beside the player, ready to light.
    w.buildings.push({ kind: 'signal', x: p.x + 75, y: p.y - 55, lit: false, hp: 100 });
    w.buildings.push({ kind: 'campfire', x: p.x - 120, y: p.y + 40, lit: true, hp: 100 });
    w.buildings.push({ kind: 'shelter', x: p.x - 170, y: p.y - 110, lit: false, hp: 100 });
    addWolf(game, 1500, 780, 'stalk');
    setQuestProgress(game, {
      gathered: { wood: 20, stone: 12, fiber: 11, berry: 6, fish: 4 },
      built: { campfire: 1, shelter: 1, snare: 1, signal: 1 },
      crafted: { spear: 1, torch: 1, axe: 1 },
      cooked: 3, mealsEaten: 5, wolvesSlain: 3, builtTotal: 4, stormsSurvived: 1, day: 4, signalLit: false,
    });
    game.addToast('⛈ A storm rolls in — get near the fire!');
    game.contextLabel = 'E — Light the signal fire';
  }
}
