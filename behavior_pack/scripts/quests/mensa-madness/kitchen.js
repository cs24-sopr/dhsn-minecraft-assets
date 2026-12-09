import { world } from '@minecraft/server'
import { isSameBlock } from '../../events/area.js'
import { acceptIntroduction, RECIPE_INGREDIENT_COUNT } from './persist.js'

const FURNACE_FUEL_SLOT = 1
const isButton = (typeId) =>
    typeId.startsWith('minecraft:') && typeId.endsWith('_button')
const isBarrel = (typeId) => typeId === 'minecraft:barrel'

export const STATIONS = {
    washButton: { label: 'Händewaschen-Knopf', accepts: isButton },
    ingredientBarrel: {
        label: 'Zutatenfass',
        accepts: isBarrel,
        minimumItemTypes: RECIPE_INGREDIENT_COUNT,
    },
    hopper: {
        label: 'Trichter unter dem Kessel',
        accepts: (typeId) => typeId === 'minecraft:hopper',
    },
    cookButton: { label: 'Suppe-kochen-Knopf', accepts: isButton },
    soupDispenser: {
        label: 'Suppenausgabe (Dispenser)',
        accepts: (typeId) => typeId === 'minecraft:dispenser',
    },
    fuelBarrel: {
        label: 'Brennstofffass',
        accepts: isBarrel,
        minimumItemTypes: 1,
    },
    furnace: {
        label: 'Ofen',
        accepts: (typeId) =>
            typeId === 'minecraft:furnace' ||
            typeId === 'minecraft:lit_furnace',
    },
}

/** @typedef {import('./persist.js').BlockLocation} BlockLocation */

/**
 * @param {BlockLocation | undefined} first
 * @param {BlockLocation | undefined} second
 */
export function sameLocation(first, second) {
    if (!first || !second) return false
    return (
        first.dimensionId === second.dimensionId &&
        isSameBlock(first.position, second.position)
    )
}

/**
 * Gets and verifies the live block only while its chunk is loaded.
 * @param {keyof typeof STATIONS} role
 * @param {BlockLocation | undefined} location
 */
export function getStationBlock(role, location) {
    const { label, accepts } = STATIONS[role]
    if (!location) throw new Error(`${label}: nicht gesetzt.`)
    const dimension = world.getDimension(location.dimensionId)
    if (!dimension.isChunkLoaded(location.position)) {
        throw new Error(
            `${label}: Der Bereich ist nicht geladen. Geh zur Markierung und prüfe erneut.`
        )
    }
    const block = dimension.getBlock(location.position)
    if (!block || !accepts(block.typeId)) {
        throw new Error(
            `${label}: Am Ziel steht ${block?.typeId ?? 'kein verfügbarer Block'}.`
        )
    }
    return block
}

/**
 * @param {'hopper' | 'furnace'} role
 * @param {BlockLocation | undefined} location
 */
function getInputInventory(role, location) {
    const block = getStationBlock(role, location)
    const inventory = block.getComponent('minecraft:inventory')?.container
    if (!inventory) throw new Error(`${STATIONS[role].label}: Das Inventar ist nicht verfügbar.`)
    return inventory
}

/**
 * Reads the current stock without changing the barrel. Each item type counts once.
 * @param {'ingredientBarrel' | 'fuelBarrel'} role
 * @param {import('@minecraft/server').Block} barrel
 */
export function readBarrelOptions(role, barrel) {
    const { label, minimumItemTypes } = STATIONS[role]
    const inventory = barrel.getComponent('minecraft:inventory')?.container
    if (!inventory) throw new Error(`${label}: Das Inventar ist nicht verfügbar.`)

    const types = new Set()
    for (let slot = 0; slot < inventory.size; slot++) {
        const item = inventory.getItem(slot)
        if (item) types.add(item.typeId)
    }
    if (types.size < minimumItemTypes) {
        const problem = role === 'ingredientBarrel'
            ? `Lege mindestens ${minimumItemTypes} verschiedene Zutaten hinein.`
            : 'Lege mindestens einen Brennstoff hinein.'
        throw new Error(`${label}: ${problem}`)
    }
    return [...types]
}

/**
 * @param {import('./persist.js').Layout['stations']} stations
 * @param {import('./persist.js').Recipe} [previousRecipe]
 * @returns {import('./persist.js').Recipe}
 */
function chooseRecipe(stations, previousRecipe) {
    const { ingredientBarrel, fuelBarrel } = stations
    if (sameLocation(ingredientBarrel, fuelBarrel)) {
        throw new Error(
            'Zutaten und Brennstoff brauchen zwei verschiedene Fässer.'
        )
    }
    const ingredientOptions = readBarrelOptions(
        'ingredientBarrel',
        getStationBlock('ingredientBarrel', ingredientBarrel)
    )
    const fuelOptions = readBarrelOptions(
        'fuelBarrel',
        getStationBlock('fuelBarrel', fuelBarrel)
    )

    const ingredients = []
    for (let i = 0; i < RECIPE_INGREDIENT_COUNT; i++) {
        const index = Math.floor(Math.random() * ingredientOptions.length)
        ingredients.push(...ingredientOptions.splice(index, 1))
    }
    // Replace one ingredient if the draw would repeat the previous set and there is a spare option.
    if (
        previousRecipe &&
        ingredientOptions.length > 0 &&
        ingredients.every((typeId) => previousRecipe.ingredients.includes(typeId))
    ) {
        const index = Math.floor(Math.random() * ingredients.length)
        ingredients[index] = ingredientOptions[
            Math.floor(Math.random() * ingredientOptions.length)
        ]
    }
    const newFuelOptions = fuelOptions.length > 1
        ? fuelOptions.filter((typeId) => typeId !== previousRecipe?.fuel)
        : fuelOptions
    const fuel = newFuelOptions[Math.floor(Math.random() * newFuelOptions.length)]
    return { ingredients, fuel }
}

/**
 * Starts a new recipe with empty inputs. Restore the old contents if the start fails.
 * @param {import('./persist.js').Layout['stations']} stations
 * @param {import('./persist.js').Recipe} [previousRecipe]
 */
export function startAttempt(stations, previousRecipe) {
    const recipe = chooseRecipe(stations, previousRecipe)
    const inputs = [
        getInputInventory('hopper', stations.hopper),
        getInputInventory('furnace', stations.furnace),
    ]
    const occupiedSlots = []
    for (const inventory of inputs) {
        for (let slot = 0; slot < inventory.size; slot++) {
            const item = inventory.getItem(slot)
            if (item) occupiedSlots.push({ inventory, slot, item })
        }
    }

    let cleared = 0
    try {
        for (const { inventory, slot } of occupiedSlots) {
            inventory.setItem(slot)
            cleared++
        }
        acceptIntroduction(recipe)
    } catch (error) {
        for (const { inventory, slot, item } of occupiedSlots.slice(0, cleared)) {
            try {
                inventory.setItem(slot, item)
            } catch (restoreError) {
                console.error(`[Mensa Madness kitchen reset]: ${String(restoreError)}`)
            }
        }
        throw error
    }
    return recipe
}

/** @param {import('./persist.js').Layout['stations']} stations */
export function getEmptyInputHints(stations) {
    const hints = []
    const ingredients = getInputInventory('hopper', stations.hopper)
    if (ingredients.emptySlotsCount === ingredients.size) {
        hints.push('Im Suppentopf ist noch nichts drin. Gib erst die Zutaten hinein.')
    }

    const inventory = getInputInventory('furnace', stations.furnace)
    const fuel = inventory.getItem(FURNACE_FUEL_SLOT)
    if (!fuel || fuel.typeId === 'minecraft:bucket') {
        hints.push('Im Ofen fehlt noch der Brennstoff. Leg unten etwas hinein.')
    }
    return hints
}
