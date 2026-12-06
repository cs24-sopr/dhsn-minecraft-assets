import { world } from '@minecraft/server'
import { boxOf } from '../../util/setup-menu.js'
import * as Persist from './persist.js'
import { initializeQuest, stopQuest } from './quest.js'
import { initializeLucasCleanup, OTHER_QUEST_LUCAS_TAG } from './utils.js'

/** @type {boolean} Prevents overlapping reset requests from the setup menu. */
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
    await restartQuest(player, config)
}

/**
 * Loads the saved map settings and resumes progress when a player joins the world.
 * It does not reset progress or require a coach's chunk to already be loaded.
 * Existing runs are shared by initializeQuest; completed quests stay completed.
 * @param {import('@minecraft/server').Player} player Player joining the world.
 * @returns {void} Returns after starting the asynchronous quest, without awaiting completion.
 * @throws {Error} If configuration, saved progress, or cleanup cannot be read/applied.
 */
export function resumeConfiguredQuest(player) {
    if (restarting || !player.isValid) return
    const config = readQuestConfig()
    initializeLucasCleanup()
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
 * The nearest existing Lucas is selected on entry; NPCs and prior rewards are not
 * recreated or removed by the reset. Later quest failures are reported in chat.
 * @param {import('@minecraft/server').Player} player Builder requesting the reset.
 * @param {import('./quest.js').QuestConfig} config Validated configuration for this run.
 * @returns {Promise<void>} Resolves after cleanup and registration of the new run.
 * @throws {Error} If a reset is in progress, setup is incomplete, or storage/API access fails.
 */
async function restartQuest(player, config) {
    if (restarting) throw new Error('Die Quest wird bereits neu gestartet.')
    const dimensions = [
        ...new Set(config.zones.map((zone) => zone.dimensionId)),
    ].map((dimensionId) => world.getDimension(dimensionId))
    if (
        !dimensions.some(
            (dimension) =>
                dimension.getEntities({
                    type: 'dhsn:ersti_coach',
                    excludeTags: [OTHER_QUEST_LUCAS_TAG],
                }).length > 0
        )
    ) {
        throw new Error(
            'Bitte mindestens einen Lucas in einer Eingangs-Dimension platzieren.'
        )
    }

    restarting = true
    try {
        await stopQuest()
        if (!player.isValid) {
            throw new Error('Der Spieler ist nicht mehr verfügbar.')
        }
        Persist.resetQuestProgress()
        initializeLucasCleanup()
        void initializeQuest(config).catch((error) => {
            const message =
                error instanceof Error ? error.message : String(error)
            console.error(`[Operation Erstsemester]: ${message}`)
            if (player.isValid)
                player.sendMessage(`§cQuest fehlgeschlagen: ${message}`)
        })
        player.sendMessage(
            `§aOperation Erstsemester gestartet/zurückgesetzt (${config.zones.length} Eingänge). Betritt einen Eingang, um zu beginnen.`
        )
    } finally {
        restarting = false
    }
}
