// Seeded random numbers for GEARWORKS: one tiny generator, used by the world,
// the staged screenshot scenes and the sand spray, so a scene rebuilt from the
// same seed plays out exactly the same way twice.
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function nextUint32() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0);
  }
  return {
    /** Float in [0, 1). */
    next() {
      return nextUint32() / 4294967296;
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + (max - min) * this.next();
    },
    /** Integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** Pick one element of an array. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
