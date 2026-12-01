// Crafting and building: seven recipes that turn gathered resources into the
// tools and structures survival depends on. Build mode shows a ghost preview
// under the mouse; a click places the building if the ground is free.
export const RECIPES = [
  { id: 'campfire', key: '1', name: 'Campfire', cost: { wood: 5, stone: 3 },
    desc: 'Light + warmth. Cook fish and meat here.', place: true, kind: 'campfire' },
  { id: 'shelter', key: '2', name: 'Shelter', cost: { wood: 8, fiber: 4 },
    desc: 'Sleep to skip the night and heal.', place: true, kind: 'shelter' },
  { id: 'snare', key: '3', name: 'Snare Trap', cost: { wood: 2, fiber: 3 },
    desc: 'Catches a hare each morning in the grass.', place: true, kind: 'snare' },
  { id: 'spear', key: '4', name: 'Spear', cost: { wood: 2, stone: 2 },
    desc: 'Click to swing. 26 damage, keeps wolves off.', place: false, tool: 'hasSpear' },
  { id: 'torch', key: '5', name: 'Torch', cost: { wood: 1, fiber: 1 },
    desc: 'Light that follows you at night; wolves keep distance.', place: false, tool: 'hasTorch' },
  { id: 'axe', key: '6', name: 'Stone Axe', cost: { wood: 2, stone: 2 },
    desc: 'Chop trees twice as fast.', place: false, tool: 'hasAxe' },
  { id: 'signal', key: '7', name: 'Signal Fire', cost: { wood: 10, stone: 5, fiber: 3 },
    desc: 'Build on the beach, light it, and get rescued.', place: true, kind: 'signal' },
];

export class Crafting {
  constructor(player, world, fx) {
    this.player = player;
    this.world = world;
    this.fx = fx;
    this.open = false;
    this.selected = RECIPES[0];
    this.builtCount = 0;
    this.craftedTools = new Set();
  }

  canAfford(recipe) {
    return Object.entries(recipe.cost).every(([k, v]) => this.player.count(k) >= v);
  }
  alreadyHave(recipe) {
    return recipe.tool ? !!this.player[recipe.tool] : false;
  }

  // Craft a tool instantly; placeable recipes enter ghost-preview mode.
  craft(recipe) {
    const p = this.player;
    if (!recipe) return 'Pick a recipe first';
    if (this.alreadyHave(recipe)) return `You already have a ${recipe.name}`;
    if (!this.canAfford(recipe)) return `Not enough: need ${this.costText(recipe.cost)}`;
    if (recipe.place) { this.selected = recipe; return null; } // ghost preview follows the mouse
    p.spend(recipe.cost);
    p[recipe.tool] = true;
    this.craftedTools.add(recipe.id);
    this.fx.sound.craft();
    this.fx.addFloat(p.x, p.y - 30, `Crafted ${recipe.name}!`, '#8aff9e');
    if (this.fx.onCrafted) this.fx.onCrafted(recipe);
    return `Crafted ${recipe.name}!`;
  }

  // True when the ghost preview may be placed at the mouse position.
  placementOk(x, y) {
    if (!this.world.isWalkable(x, y)) return false;
    if (this.world.nearestBuilding(x, y, 70)) return false;
    if (this.world.nearestNode(x, y, 50)) return false;
    const p = this.player;
    if (Math.hypot(p.x - x, p.y - y) > 220) return false;
    return true;
  }

  placeSelected(x, y) {
    const recipe = this.selected;
    if (!recipe || !recipe.place) return false;
    if (!this.placementOk(x, y)) return false;
    if (!this.player.spend(recipe.cost)) return false;
    const building = { kind: recipe.kind, x, y, lit: recipe.kind === 'campfire',
      hp: 100, caught: false, born: Date.now() };
    this.world.buildings.push(building);
    this.builtCount++;
    this.fx.sound.craft();
    if (recipe.kind === 'campfire') this.fx.sound.fireLit();
    this.fx.addFloat(x, y - 30, `Built ${recipe.name}!`, '#8aff9e');
    if (this.fx.onBuilt) this.fx.onBuilt(recipe, building);
    return true;
  }

  costText(cost) {
    return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
  }

  // Snares catch a hare overnight; the player collects it in the morning.
  morningCatch() {
    let caught = 0;
    for (const b of this.world.buildings) {
      if (b.kind === 'snare' && !b.caught) { b.caught = true; caught++; }
    }
    return caught;
  }
  collectSnare(b) {
    if (b.kind !== 'snare' || !b.caught) return false;
    b.caught = false;
    this.player.addItem('meat', 1);
    this.fx.addFloat(b.x, b.y - 24, '+1 Wolf Meat (snare)', '#ffb347');
    return true;
  }
}
