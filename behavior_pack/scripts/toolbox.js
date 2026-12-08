import { system, world } from "@minecraft/server";
import { onBlockInteract } from "./events/index.js";

// The toolbox (dhsn:toolbox, asset #126) repairs cracks (dhsn:cracks, asset #131) – project#189.
// Right-click a crack with the toolbox in the hand:
//   1st click: the crack is sealed – it stops steaming and hissing (cracks.js asks isCrackSilenced),
//   2nd click: the crack is repaired – the block disappears.
// Without the toolbox in the hand nothing happens. The toolbox item itself is not used up.
//
// Quests can take part (e.g. "Hitze-Hilfe", project#202):
//   setCrackRepairPolicy(fn)  decides whether a click may repair this crack (e.g. only the quest's leaks while the
//                             quest runs). Without a policy every crack can be repaired.
//   onCrackRepair(callback)   is told about every step ("silenced" or "removed"), e.g. for progress and texts.
// Which cracks are sealed is saved in the world (dhsn:silenced_cracks), so it survives /reload and restarting.
// Documentation: docs/toolbox.md

export const TOOLBOX_ITEM = "dhsn:toolbox";
export const CRACK_BLOCK = "dhsn:cracks";

// Saved in the world: the sealed cracks that still exist, as "dimension|x|y|z". dhsn:map_cleanup deletes it, then
// the cracks steam again (the cleaned map starts with open cracks).
const SILENCED_PROPERTY = "dhsn:silenced_cracks";

const SEAL_SOUND = "random.anvil_use";
const REPAIR_SOUND = "random.anvil_use";
const REPAIR_PARTICLE = "minecraft:villager_happy";

/**
 * @typedef {{ x: number, y: number, z: number }} Vector3
 * @typedef {"silenced" | "removed"} RepairStep silenced: the 1st click (no more steam); removed: the 2nd click (block gone).
 * @typedef {object} CrackRepairEvent
 * @property {import("@minecraft/server").Player} player
 * @property {string} dimensionId
 * @property {Vector3} location The block position of the crack.
 * @property {RepairStep} step
 */

const keyOf = (dimensionId, { x, y, z }) => `${dimensionId}|${Math.floor(x)}|${Math.floor(y)}|${Math.floor(z)}`;

/** @type {Set<string> | undefined} The sealed cracks, read once from the world. */
let silenced;

function silencedSet() {
    if (silenced) return silenced;
    silenced = new Set();
    try {
        const raw = world.getDynamicProperty(SILENCED_PROPERTY);
        const list = typeof raw === "string" ? JSON.parse(raw) : [];
        if (Array.isArray(list)) for (const key of list) if (typeof key === "string") silenced.add(key);
    } catch (error) {
        console.warn(`[toolbox] ${SILENCED_PROPERTY} is broken and counts as empty: ${error}`);
    }
    return silenced;
}

function saveSilenced() {
    const set = silencedSet();
    world.setDynamicProperty(SILENCED_PROPERTY, set.size > 0 ? JSON.stringify([...set]) : undefined);
}

/**
 * True if the crack at this block was sealed with the toolbox (it should not steam). Used by cracks.js.
 * @param {import("@minecraft/server").Block} block
 */
export function isCrackSilenced(block) {
    try {
        return silencedSet().has(keyOf(block.dimension.id, block.location));
    } catch {
        return false;
    }
}

/**
 * Makes a crack steam again (e.g. when a quest is reset). Does not place a block.
 * @param {string} dimensionId
 * @param {Vector3} location
 */
export function unsilenceCrack(dimensionId, location) {
    if (silencedSet().delete(keyOf(dimensionId, location))) saveSilenced();
}

/** @type {((event: { player: import("@minecraft/server").Player, block: import("@minecraft/server").Block, step: RepairStep }) => boolean) | undefined} */
let policy;

/**
 * Sets who decides whether a click may seal or remove a crack. The function gets the player, the crack block and the
 * step it would do, and returns true to allow it. One policy at a time; undefined removes it (every crack allowed).
 * @param {typeof policy} fn
 */
export function setCrackRepairPolicy(fn) {
    policy = fn;
}

/** @type {((event: CrackRepairEvent) => void)[]} */
const repairListeners = [];

/**
 * Calls the callback after every repair step.
 * @param {(event: CrackRepairEvent) => void} callback
 * @returns {() => void} Call to stop listening.
 */
export function onCrackRepair(callback) {
    repairListeners.push(callback);
    return () => {
        const index = repairListeners.indexOf(callback);
        if (index >= 0) repairListeners.splice(index, 1);
    };
}

/** True if the player holds the toolbox in the selected slot. */
function holdsToolbox(player) {
    try {
        const container = player.getComponent("minecraft:inventory")?.container;
        return container?.getItem(player.selectedSlotIndex)?.typeId === TOOLBOX_ITEM;
    } catch {
        return false;
    }
}

function tell(event) {
    for (const listener of [...repairListeners]) {
        try {
            listener(event);
        } catch (error) {
            console.warn(`[toolbox] A repair listener failed: ${error}`);
        }
    }
}

/** One click with the toolbox on a crack. */
function useToolbox(player, block) {
    if (!holdsToolbox(player) || block.typeId !== CRACK_BLOCK) return;
    const dimension = block.dimension;
    const location = { ...block.location };
    const key = keyOf(dimension.id, location);
    const step = silencedSet().has(key) ? "removed" : "silenced";
    if (policy && !policy({ player, block, step })) return;

    const center = { x: location.x + 0.5, y: location.y + 0.5, z: location.z + 0.5 };
    if (step === "silenced") {
        silencedSet().add(key);
        saveSilenced();
        dimension.playSound(SEAL_SOUND, center, { volume: 0.8, pitch: 1.2 });
    } else {
        block.setType("minecraft:air");
        silencedSet().delete(key);
        saveSilenced();
        dimension.playSound(REPAIR_SOUND, center, { volume: 0.8, pitch: 0.9 });
        try {
            dimension.spawnParticle(REPAIR_PARTICLE, center);
        } catch {
            // Only decoration.
        }
    }
    tell({ player, dimensionId: dimension.id, location, step });
}

// Every dimension: the crack block is the same everywhere. The callback runs one tick after the click.
for (const dimension of ["overworld", "nether", "the_end"]) {
    onBlockInteract({ blockType: CRACK_BLOCK, dimension }, ({ player, block }) => {
        try {
            useToolbox(player, block);
        } catch (error) {
            console.warn(`[toolbox] Repairing a crack failed: ${error}`);
        }
    });
}

// A sealed crack that was broken or replaced otherwise is forgotten, so the saved list does not grow forever.
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => {
    if (brokenBlockPermutation.type.id !== CRACK_BLOCK) return;
    system.run(() => unsilenceCrack(block.dimension.id, block.location));
});
