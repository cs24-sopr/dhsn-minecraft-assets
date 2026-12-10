import { world } from '@minecraft/server'
import { parseJson } from '../../util/storage.js'

const LAYOUT_PROPERTY = 'dhsn:mensa_madness_map_layout'
const INTRO_ACCEPTED_PROPERTY = 'dhsn:mensa_madness_intro_accepted'
const RETIRED_STATION_ROLES = new Set([
    'servingShelf',
    'dispenser',
    'dropper',
    'soupDispenser',
    'ingredientChest',
])

export const RECIPE_INGREDIENT_COUNT = 3

/** @typedef {{ ingredients: string[], fuel: string }} Recipe */
/** @typedef {'hands' | 'lateWashing' | 'ingredients' | 'ingredientAmount' | 'fuel' | 'fuelAmount' | 'oven'} CookingMistake */
/** @typedef {{ targetEcts: number, paid?: true }} CompletionReward */
/** @typedef {{ id: string, mistakes: CookingMistake[], tasted?: boolean, reward?: CompletionReward }} CookedSoup */
/** @typedef {{ washedHands?: boolean, openedBeforeWashing?: boolean, soup?: CookedSoup }} Attempt */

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

/** @returns {{ accepted: boolean, recipe?: Recipe, attempt: Attempt }} */
export function readIntroduction() {
    const raw = world.getDynamicProperty(INTRO_ACCEPTED_PROPERTY)
    // Earlier worlds saved acceptance before recipes were available.
    if (raw === true) return { accepted: true, attempt: {} }

    const saved = parseJson(INTRO_ACCEPTED_PROPERTY, raw)
    if (
        !Array.isArray(saved?.ingredients) ||
        saved.ingredients.length !== RECIPE_INGREDIENT_COUNT ||
        !saved.ingredients.every(
            (typeId) => typeof typeId === 'string' && typeId.length > 0
        ) ||
        new Set(saved.ingredients).size !== RECIPE_INGREDIENT_COUNT ||
        typeof saved.fuel !== 'string' ||
        saved.fuel.length === 0
    ) {
        return { accepted: false, attempt: {} }
    }

    const { ingredients, fuel, attempt } = saved
    return { accepted: true, recipe: { ingredients, fuel }, attempt: attempt ?? {} }
}

/**
 * @param {Recipe} recipe
 * @param {Attempt} attempt
 */
export function writeAttempt(recipe, attempt = {}) {
    world.setDynamicProperty(INTRO_ACCEPTED_PROPERTY, JSON.stringify({ ...recipe, attempt }))
}

export function clearProgress() {
    world.setDynamicProperty(INTRO_ACCEPTED_PROPERTY, undefined)
}
