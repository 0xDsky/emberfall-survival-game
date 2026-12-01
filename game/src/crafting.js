// Crafting: the recipes, what they cost, and what they make. A recipe is a key into CRAFT with
// its ingredient counts; 'cooked' also needs a lit campfire nearby. Nothing here draws.
import { CRAFT, FIRE } from './config.js';

export const RECIPE_ORDER = ['campfire', 'spear', 'torch', 'wall', 'cooked'];

/** True when the player can afford `key` right now (and, for cooking, stands by a lit fire). */
export function canCraft(player, key, nearFire) {
  const recipe = CRAFT[key];
  if (!recipe) return false;
  if (key === 'spear' && player.spear) return false;
  if (key === 'torch' && player.torch) return false;
  if (recipe.needsFire && !nearFire) return false;
  for (const item of Object.keys(recipe)) {
    if (item === 'name' || item === 'desc' || item === 'needsFire') continue;
    if ((player.inv[item] ?? 0) < recipe[item]) return false;
  }
  return true;
}

/**
 * Pay for `key` and return what it makes: { made: 'campfire'|'spear'|'torch'|'wall'|'cooked' }.
 * The caller places the structure or sets the flag. Returns null when it cannot be afforded.
 */
export function craft(player, key, nearFire) {
  if (!canCraft(player, key, nearFire)) return null;
  const recipe = CRAFT[key];
  for (const item of Object.keys(recipe)) {
    if (item === 'name' || item === 'desc' || item === 'needsFire') continue;
    player.inv[item] -= recipe[item];
  }
  if (key === 'spear') player.spear = true;
  if (key === 'torch') player.torch = true;
  if (key === 'cooked') player.inv.cooked += 1;
  return { made: key };
}

/** How much wood refuels a campfire, and how much burn time that buys. */
export function refuelCost() {
  return { wood: FIRE.refuelWood, seconds: FIRE.refuelTime };
}
