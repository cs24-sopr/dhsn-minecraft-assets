import { LocationInUnloadedChunkError, world } from '@minecraft/server'
import { boxOf } from '../../util/setup-menu.js'
import * as Persist from './persist.js'
import { initializeQuest, stopQuest } from './quest.js'
import { initializeLucasCleanup, removeQuestLucases } from './utils.js'

/** @type {boolean} Prevents overlapping resets from the menu and map cleanup. */
let restarting = false

/**
 * Reads and validates a complete configuration snapshot for one quest run.
 * Incomplete corners, missing offices, and unknown dimensions are rejected before
 * the current run or its progress can be changed. Both offices share a dimension.
 * @returns {import('./quest.js').QuestConfig} Independent configuration read from world storage.
 * @throws {Error} If settings are missing, malformed, or reference invalid dimensions.
 */
export function readQuestConfig() {
    const humboldt113 = Persist.readMrsHumboldtConfig(113)
    const humboldt114 = Persist.readMrsHumboldtConfig(114)
    if (!humboldt113 || !humboldt114) {
        throw new Error(
            'Bitte die Positionen für Frau Humboldt in Raum 113 und 114 setzen.'
        )
    }
    if (humboldt113.dimensionId !== humboldt114.dimensionId) {
        throw new Error(
            'Die Räume 113 und 114 müssen in derselben Dimension liegen.'
        )
    }
    const zones = Persist.readEntryZones().map((entry, index) => {
        const bounds = boxOf(entry, { below: 0, above: 2 })
        if (!bounds || !entry.dimensionId) {
            throw new Error(
                `Bitte beide Ecken für Eingang ${index + 1} setzen.`
            )
        }
        return { dimensionId: entry.dimensionId, ...bounds }
    })
    if (zones.length === 0) {
        throw new Error('Bitte mindestens einen Eingang hinzufügen.')
    }
    const dimensionIds = new Set([
        humboldt113.dimensionId,
        humboldt114.dimensionId,
        ...zones.map((zone) => zone.dimensionId),
    ])
    for (const dimensionId of dimensionIds) world.getDimension(dimensionId)

    return { mrsHumboldt: { 113: humboldt113, 114: humboldt114 }, zones }
}

/**
 * Starts a fresh quest using a validated snapshot of the world's saved settings.
 * @param {import('@minecraft/server').Player} player Builder requesting the start.
 * @returns {Promise<void>} Resolves after the new entrance listeners are armed.
 * @throws {Error} If setup is incomplete or invalid, or restarting fails.
 */
export async function restartConfiguredQuest(player) {
    const config = readQuestConfig()
    const placements = readConfiguredLucasPlacements(config)
    readNextLucasGeneration()
    await restartQuest(player, config, placements)
}

/**
 * Validates saved Lucas placements before creating a spawn plan.
 * Unloaded chunks are allowed and their spawns can be queued.
 * @returns {Persist.LucasPlacement[]} Complete placement snapshots for the new group.
 * @throws {Error} If placements, dimensions, or loaded spawn coordinates are invalid.
 */
function readLucasPlacements() {
    return Persist.readLucasPlacements().map((placement, index) => {
        if (!placement) {
            throw new Error(`Bitte die Position für Lucas ${index + 1} setzen.`)
        }
        const dimension = world.getDimension(placement.dimensionId)
        try {
            dimension.getBlock({
                x: Math.floor(placement.position.x),
                y: Math.floor(placement.position.y),
                z: Math.floor(placement.position.z),
            })
        } catch (error) {
            if (!(error instanceof LocationInUnloadedChunkError)) throw error
        }
        return placement
    })
}

/**
 * @param {import('./quest.js').QuestConfig} config Entrance dimensions to cover.
 * @returns {Persist.LucasPlacement[]} Validated placements for the quest.
 */
function readConfiguredLucasPlacements(config) {
    const placements = readLucasPlacements()
    if (placements.length === 0) {
        throw new Error('Bitte mindestens eine Lucas-Platzierung hinzufügen.')
    }
    for (const zone of config.zones) {
        if (
            !placements.some(
                (placement) =>
                    world.getDimension(placement.dimensionId).id ===
                    world.getDimension(zone.dimensionId).id
            )
        ) {
            throw new Error(
                'Bitte in jeder Eingangs-Dimension eine Lucas-Platzierung setzen.'
            )
        }
    }
    return placements
}

/**
 * Resumes pending coach spawns and runs the quest after Awakening is complete.
 * Existing progress is preserved. An interrupted builder reset is finished
 * before new quest listeners are armed.
 * Existing runs are shared by initializeQuest; completed quests stay completed.
 * @param {import('@minecraft/server').Player} player Player starting or resuming.
 * @param {boolean} awakeningComplete Whether the player has finished Awakening.
 * @returns {void} Returns after starting the asynchronous quest, without awaiting completion.
 * @throws {Error} If configuration, saved progress, or cleanup cannot be read/applied.
 */
export function resumeConfiguredQuest(player, awakeningComplete) {
    if (restarting || !player.isValid) return
    finishPendingLucasReset()
    const spawnPlan = Persist.readLucasSpawnPlan()
    const questCompleted = Persist.isQuestCompleted()
    if (spawnPlan || questCompleted) initializeLucasCleanup()
    if (!awakeningComplete || questCompleted) return

    const config = readQuestConfig()
    if (!spawnPlan && !Persist.readLucasDialogResult()?.confirmed) {
        // Existing worlds may have saved placements without a spawn plan.
        const pending = readConfiguredLucasPlacements(config)
        const currentGeneration = Persist.readLucasGeneration()
        const generation = currentGeneration || 1
        if (currentGeneration === 0) Persist.writeLucasGeneration(generation)
        Persist.writeLucasSpawnPlan({ generation, pending, resetPending: false })
    }
    if (!spawnPlan) initializeLucasCleanup()
    void initializeQuest(config).catch((error) => {
        const message = error instanceof Error ? error.message : String(error)
        console.error(`[Operation Erstsemester]: ${message}`)
        if (player.isValid)
            player.sendMessage(`§cQuest fehlgeschlagen: ${message}`)
    })
}

/**
 * Validates placements, stops the old run, preserves map settings while resetting
 * progress, and starts one new run without waiting for the whole quest to finish.
 * Saves a new generation and its spawn plan before removing old coaches. Unloaded
 * positions are retried independently, including after reload. Prior rewards remain.
 * @param {import('@minecraft/server').Player} player Builder requesting the reset.
 * @param {import('./quest.js').QuestConfig} config Validated configuration for this run.
 * @param {Persist.LucasPlacement[]} placements Validated Lucas placement snapshots.
 * @returns {Promise<void>} Resolves after cleanup and registration of the new run.
 * @throws {Error} If a reset is in progress, setup is incomplete, or storage/API access fails.
 */
async function restartQuest(player, config, placements) {
    if (restarting) throw new Error('Die Quest wird bereits neu gestartet.')

    restarting = true
    try {
        await stopQuest()
        if (!player.isValid) {
            throw new Error('Der Spieler ist nicht mehr verfügbar.')
        }
        queueLucasReset(placements)
        finishPendingLucasReset()
        initializeLucasCleanup()
        void initializeQuest(config).catch((error) => {
            const message =
                error instanceof Error ? error.message : String(error)
            console.error(`[Operation Erstsemester]: ${message}`)
            if (player.isValid)
                player.sendMessage(`§cQuest fehlgeschlagen: ${message}`)
        })
        player.sendMessage(
            `§aOperation Erstsemester gestartet/zurückgesetzt (${config.zones.length} Eingänge, ${placements.length} Lucas-Platzierungen). Lucas erscheint, sobald der jeweilige Chunk geladen ist. Betritt einen Eingang, um zu beginnen.`
        )
    } finally {
        restarting = false
    }
}

/** Restores the saved locations during map cleanup without starting a quest run. */
export async function resetLucasAfterMapCleanup() {
    if (restarting) {
        throw new Error('Operation Erstsemester wird bereits zurückgesetzt.')
    }
    restarting = true
    try {
        const placements = readLucasPlacements()
        if (placements.length === 0 && Persist.readLucasGeneration() === 0) return
        queueLucasReset(placements)
        await stopQuest()
        finishPendingLucasReset()
        initializeLucasCleanup()
    } finally {
        restarting = false
    }
}

/** @param {Persist.LucasPlacement[]} placements Placements to restore in a new generation. */
function queueLucasReset(placements) {
    Persist.writeLucasSpawnPlan({
        generation: readNextLucasGeneration(),
        pending: placements,
        resetPending: true,
    })
}

/**
 * Computes the next counter value without changing progress or entities.
 * @returns {number} Next safe-integer generation.
 * @throws {Error} If the counter is damaged, exhausted, or cannot be read.
 */
function readNextLucasGeneration() {
    const generation = Persist.readLucasGeneration()
    if (generation >= Number.MAX_SAFE_INTEGER) {
        throw new Error('Der Lucas-Generationszähler ist ausgeschöpft.')
    }
    return generation + 1
}

/**
 * Finishes a durably requested reset before quest listeners can be armed again.
 * The old run must already be stopped. Repeating after a partial failure is safe:
 * the counter is committed once, old generations are removed, and progress cleared.
 * @returns {void} No action when no reset is pending.
 * @throws {Error} If the counter/plan disagree, cleanup fails, or storage fails.
 */
function finishPendingLucasReset() {
    const plan = Persist.readLucasSpawnPlan()
    if (!plan?.resetPending) return
    const generation = Persist.readLucasGeneration()
    if (plan.generation === generation + 1) {
        Persist.writeLucasGeneration(plan.generation)
    } else if (plan.generation !== generation) {
        throw new Error(
            'Lucas-Generation und ausstehender Reset passen nicht zusammen.'
        )
    }
    removeQuestLucases(plan.generation)
    Persist.resetQuestProgress()
    Persist.writeLucasSpawnPlan({ ...plan, resetPending: false })
}
