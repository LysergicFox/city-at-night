/**
 * The city's easter eggs and which ones this visitor has found, kept in
 * localStorage so the count survives between visits. The HUD shows the
 * counter; the 3D toys call discover() when they're used.
 *
 * Every egg is documented in docs/EASTER_EGGS.md: keep the two in step.
 */

export interface Egg {
  id: string;
  name: string;
  /** Shown in the found list once discovered. */
  where: string;
}

export const EGGS: Egg[] = [
  { id: 'radio', name: 'Tune the radio', where: 'Izakaya' },
  { id: 'tv', name: 'Channel surfing', where: 'Izakaya' },
  { id: 'catcam', name: 'Cat cam', where: 'Izakaya' },
  { id: 'phone', name: 'Make a call', where: 'Izakaya' },
  { id: 'ticket', name: 'Buy a meal ticket', where: 'Izakaya' },
  { id: 'cat', name: 'Say hi to the cat', where: 'Study loft' },
  { id: 'purr', name: 'Make the cat purr', where: 'Study loft' },
  { id: 'lamp', name: 'Lights out', where: 'Study loft' },
  { id: 'lantern', name: 'Paper lantern', where: 'Study loft' },
  { id: 'record', name: 'Drop the needle', where: 'Study loft' },
  { id: 'fridge', name: 'Midnight snack', where: 'Study loft' },
  { id: 'jars', name: 'Open every jar', where: 'Kinoko-dō' },
  { id: 'tonic', name: 'Brew a tonic', where: 'Kinoko-dō' },
  { id: 'puffball', name: 'Poke the puffball', where: 'Kinoko-dō' },
  { id: 'portal', name: 'Not yet…', where: 'Kinoko-dō' },
  { id: 'flush', name: 'First flush', where: 'Grow farm' },
  { id: 'golden', name: 'The golden mushroom', where: 'Grow farm' },
  { id: 'vending', name: 'Thirsty?', where: 'Street' },
  { id: 'honk', name: 'Honk!', where: 'Street' },
];

const KEY = 'city-eggs';
export const EGG_EVENT = 'city:egg';

export interface EggDetail {
  egg: Egg;
  /** How many have been found, including this one. */
  count: number;
}

function load(): Set<string> {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return new Set(Array.isArray(ids) ? ids.filter((id) => EGGS.some((e) => e.id === id)) : []);
  } catch {
    return new Set();
  }
}

/** Ids found so far. */
export function found(): Set<string> {
  return load();
}

/** Marks an egg found; announces it (window event `city:egg`) the first time only. */
export function discover(id: string) {
  const egg = EGGS.find((e) => e.id === id);
  if (!egg) return;
  const ids = load();
  if (ids.has(id)) return;
  ids.add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {}
  window.dispatchEvent(new CustomEvent<EggDetail>(EGG_EVENT, { detail: { egg, count: ids.size } }));
}

/** Forget everything found (from the found list's reset link). */
export function resetEggs() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new CustomEvent(EGG_EVENT, { detail: null }));
}
