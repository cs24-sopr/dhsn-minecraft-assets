/**
 * Spawn placement for Frau Humboldt in a study office.
 * @typedef {object} MrsHumboldtSpawn
 * @property {import('@minecraft/server').Vector3} position Spawn coordinates.
 * @property {import('@minecraft/server').Vector2} rotation Spawn pitch and yaw.
 */

/**
 * Room-specific spawn configuration for Frau Humboldt.
 * @typedef {object} MrsHumboldtConfig
 * @property {Record<113 | 114, MrsHumboldtSpawn>} spawn Placements by study office room.
 * @property {string} dimensionId Dimension containing both study offices.
 */

/** @type {MrsHumboldtConfig} */
export const MRS_HUMBOLDT = {
    dimensionId: 'minecraft:overworld',
    spawn: {
        113: {
            position: { x: 14, y: -60, z: -6 },
            rotation: { x: 0, y: 0 },
        },
        114: {
            position: { x: 14, y: -60, z: -11 },
            rotation: { x: 0, y: 0 },
        },
    },
}

/**
 * Entrance trigger configuration shared by the quest and debug setup.
 * @typedef {object} TriggerZoneConfig
 * @property {import('./quest.js').QuestZone[]} zones Entrance volumes.
 */

/** @type {TriggerZoneConfig} No entrance listeners are started before setup. */
export const TRIGGER_ZONES = { zones: [] }

/**
 * Applies discovered debug placements for the current script session.
 * @param {MrsHumboldtConfig} humboldt Discovered office placements.
 * @param {import('./quest.js').QuestZone[]} zones Discovered entrance volumes.
 * @returns {void}
 */
export function configureQuest(humboldt, zones) {
    Object.assign(MRS_HUMBOLDT, humboldt)
    TRIGGER_ZONES.zones = zones
}
