// How a crack (dhsn:cracks) looks while it is open. cracks.js shows steam for every crack; a quest can mark some cracks
// as "cold": cold air comes in from outside there, so they show snowflakes instead of steam (e.g. entrance and roof of
// "Hitze-Hilfe", project#202). Documentation: docs/toolbox.md
//
//   setColdCrackCheck(fn)   the quest decides which cracks are cold; fn({ dimensionId, location }) returns true
//   isColdCrack(block)      used by cracks.js
//   showColdDraft(block)    snowflakes and a soft hiss at the crack, used by cracks.js instead of the steam

/** @typedef {{ dimensionId: string, location: import("@minecraft/server").Vector3 }} CrackPlace */

/** @type {((crack: CrackPlace) => boolean) | undefined} */
let coldCheck;

// Snowflakes of powder snow, a few per tick of the crack (every 2 s), spread over the crack's face.
const COLD_PARTICLE = "minecraft:snowflake_particle";
const COLD_PARTICLE_COUNT = 6;
const COLD_SOUND = "random.fizz";

/**
 * Sets who decides whether a crack is cold. One check at a time; undefined removes it (every crack steams).
 * @param {((crack: CrackPlace) => boolean) | undefined} fn
 */
export function setColdCrackCheck(fn) {
    coldCheck = fn;
}

/**
 * True if cold air comes in at this crack (it shows snowflakes instead of steam).
 * @param {import("@minecraft/server").Block} block
 */
export function isColdCrack(block) {
    try {
        return coldCheck !== undefined && coldCheck({ dimensionId: block.dimension.id, location: block.location }) === true;
    } catch {
        return false;
    }
}

/**
 * Snowflakes and a soft, low hiss at a cold crack.
 * @param {import("@minecraft/server").Block} block
 */
export function showColdDraft(block) {
    const { x, y, z } = block.location;
    const dimension = block.dimension;
    dimension.playSound(COLD_SOUND, { x: x + 0.5, y: y + 0.5, z: z + 0.5 }, { volume: 0.5, pitch: 0.6 });
    for (let i = 0; i < COLD_PARTICLE_COUNT; i++) {
        try {
            dimension.spawnParticle(COLD_PARTICLE, { x: x + 0.2 + Math.random() * 0.6, y: y + 0.3 + Math.random() * 0.6, z: z + 0.2 + Math.random() * 0.6 });
        } catch {
            // Only decoration.
        }
    }
}
