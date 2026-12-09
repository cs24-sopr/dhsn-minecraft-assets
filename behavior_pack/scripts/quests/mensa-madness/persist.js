import { world } from '@minecraft/server'

const LAYOUT_PROPERTY = 'dhsn:mensa_madness_map_layout'
const INTRO_ACCEPTED_PROPERTY = 'dhsn:mensa_madness_intro_accepted'
const RETIRED_STATION_ROLES = new Set([
    'servingShelf',
    'dispenser',
    'dropper',
    'ingredientChest',
])

/** @typedef {import('@minecraft/server').Vector3} Position */
/** @typedef {{ dimensionId: string, position: Position }} BlockLocation */
/**
 * @typedef {object} Layout
 * @property {Partial<Record<string, BlockLocation>>} stations Block locations by station role.
 */

function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasDimension(value) {
    return isRecord(value) && typeof value.dimensionId === 'string' && value.dimensionId.length > 0
}

function isBlockPosition(value) {
    return isRecord(value) && [value.x, value.y, value.z].every(Number.isSafeInteger)
}

/**
 * Reads the saved layout, treating malformed marks as unset without rewriting it.
 * @returns {Layout}
 */
export function readLayout() {
    const raw = world.getDynamicProperty(LAYOUT_PROPERTY)
    if (typeof raw !== 'string') return { stations: {} }

    let saved
    try {
        saved = JSON.parse(raw)
    } catch {
        return { stations: {} }
    }
    if (!isRecord(saved)) return { stations: {} }

    const stations = Object.fromEntries(
        Object.entries(isRecord(saved.stations) ? saved.stations : {}).filter(
            ([role, mark]) => !RETIRED_STATION_ROLES.has(role) && hasDimension(mark) && isBlockPosition(mark.position)
        )
    )
    return { stations }
}

/** @param {Layout} layout */
export function writeLayout(layout) {
    world.setDynamicProperty(LAYOUT_PROPERTY, JSON.stringify(layout))
}

export function clearLayout() {
    world.setDynamicProperty(LAYOUT_PROPERTY, undefined)
}

export function hasAcceptedIntroduction() {
    return world.getDynamicProperty(INTRO_ACCEPTED_PROPERTY) === true
}

export function acceptIntroduction() {
    world.setDynamicProperty(INTRO_ACCEPTED_PROPERTY, true)
}
