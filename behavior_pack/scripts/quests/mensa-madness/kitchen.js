import { ItemStack, world } from '@minecraft/server'
import { isSameBlock } from '../../events/area.js'
import { readIntroduction, RECIPE_INGREDIENT_COUNT, writeAttempt } from './persist.js'

const FURNACE_INPUT_SLOT = 0
const FURNACE_FUEL_SLOT = 1
const FURNACE_OUTPUT_SLOT = 2
const SOUP_TYPE = 'minecraft:beetroot_soup'
const SOUP_ID_PROPERTY = 'dhsn:mensa_madness_soup_id'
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
    updateKitchenItems(inputs.flatMap(occupiedSlots), () => writeAttempt(recipe))
    return recipe
}

/** @param {import('@minecraft/server').Container} inventory */
function occupiedSlots(inventory) {
    const items = []
    for (let slot = 0; slot < inventory.size; slot++) {
        const item = inventory.getItem(slot)
        if (item) items.push({ inventory, slot, item })
    }
    return items
}

/**
 * @typedef {object} SlotChange
 * @property {import('@minecraft/server').Container} inventory
 * @property {number} slot
 * @property {ItemStack} [item] Original contents to restore if saving fails.
 * @property {ItemStack} [replacement] New contents. Omit to empty the slot.
 */

/**
 * @param {SlotChange[]} changes
 * @param {() => void} save
 */
function updateKitchenItems(changes, save) {
    let applied = 0
    try {
        for (const { inventory, slot, replacement } of changes) {
            inventory.setItem(slot, replacement)
            applied++
        }
        save()
    } catch (error) {
        for (const { inventory, slot, item } of changes.slice(0, applied).reverse()) {
            try {
                inventory.setItem(slot, item)
            } catch (restoreError) {
                console.error(`[Mensa Madness inventory restore]: ${String(restoreError)}`)
            }
        }
        throw error
    }
}

/**
 * @param {import('@minecraft/server').Player} player
 * @param {import('./persist.js').Layout['stations']} stations
 * @param {import('./persist.js').Recipe} recipe
 * @param {import('./persist.js').Attempt} attempt
 */
export function cookSoup(player, stations, recipe, attempt) {
    const ingredients = occupiedSlots(getInputInventory('hopper', stations.hopper))
    const furnace = getInputInventory('furnace', stations.furnace)
    const fuel = furnace.getItem(FURNACE_FUEL_SLOT)

    const hints = []
    if (ingredients.length === 0) {
        hints.push('Im Suppentopf ist noch nichts drin. Gib erst die Zutaten hinein.')
    }
    if (!fuel || fuel.typeId === 'minecraft:bucket') {
        hints.push('Im Ofen fehlt noch der Brennstoff. Leg unten etwas hinein.')
    }
    if (!fuel || hints.length > 0) return hints

    const inventory = player.getComponent('minecraft:inventory')?.container
    if (!inventory) throw new Error('Das Inventar des Spielers ist nicht verfügbar.')
    const slot = inventory.firstEmptySlot()
    if (slot === undefined) {
        return ['Mach erst etwas Platz für die Suppe und versuch es noch mal.']
    }

    /** @type {import('./persist.js').CookingMistake[]} */
    const mistakes = []
    if (!attempt.washedHands) mistakes.push('hands')
    else if (attempt.openedBeforeWashing) mistakes.push('lateWashing')

    const ingredientTypes = new Set(ingredients.map(({ item }) => item.typeId))
    if (
        ingredientTypes.size !== recipe.ingredients.length ||
        !recipe.ingredients.every((typeId) => ingredientTypes.has(typeId))
    ) {
        mistakes.push('ingredients')
    } else if (
        ingredients.length !== recipe.ingredients.length ||
        ingredients.some(({ item }) => item.amount !== 1)
    ) {
        mistakes.push('ingredientAmount')
    }
    if (fuel.typeId !== recipe.fuel) mistakes.push('fuel')
    else if (fuel.amount !== 1) mistakes.push('fuelAmount')
    if (furnace.getItem(FURNACE_INPUT_SLOT) || furnace.getItem(FURNACE_OUTPUT_SLOT)) {
        mistakes.push('oven')
    }

    const soup = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, mistakes }
    const bowl = new ItemStack(SOUP_TYPE)
    bowl.nameTag = 'Gekochte Suppe'
    bowl.setDynamicProperty(SOUP_ID_PROPERTY, soup.id)
    updateKitchenItems(
        [
            ...ingredients,
            { inventory: furnace, slot: FURNACE_FUEL_SLOT, item: fuel },
            { inventory, slot, replacement: bowl },
        ],
        () => writeAttempt(recipe, { ...attempt, soup })
    )
    return []
}

/**
 * @param {import('@minecraft/server').Player} player
 * @param {string} soupId
 */
export function findCookedSoup(player, soupId) {
    const inventory = player.getComponent('minecraft:inventory')?.container
    if (!inventory) return
    for (let slot = 0; slot < inventory.size; slot++) {
        const item = inventory.getItem(slot)
        if (item?.typeId === SOUP_TYPE && item.getDynamicProperty(SOUP_ID_PROPERTY) === soupId) {
            return { inventory, slot, item }
        }
    }
}

/**
 * @param {import('@minecraft/server').Player} player
 * @param {string} soupId
 */
export function tasteSoup(player, soupId) {
    const { recipe, attempt } = readIntroduction()
    const soup = attempt.soup
    if (!recipe || !soup || soup.id !== soupId || soup.tasted) return

    const bowl = findCookedSoup(player, soupId)
    if (!bowl) return

    updateKitchenItems([bowl], () => {
        writeAttempt(recipe, { ...attempt, soup: { ...soup, tasted: true } })
    })
    return soup.mistakes
}
