import { world } from '@minecraft/server'
import { boxOf } from '../../util/setup-menu.js'
import { configureQuest } from './config.js'
import * as Persist from './persist.js'
import { initializeQuest, stopQuest } from './quest.js'
import { initializeLucasCleanup } from './utils.js'

/** @type {boolean} Serializes reset requests across the menu and debug command. */
let restarting = false

/**
 * Applies the world's saved setup and starts the quest from its first checkpoint.
 * Both offices must share a dimension, as required by the runtime configuration.
 * Missing configuration is reported before changing the current run or progress.
 * @param {import('@minecraft/server').Player} player Builder requesting the start.
 * @returns {Promise<void>} Resolves after the new entrance listeners are armed.
 * @throws {Error} If setup is incomplete or invalid, or restarting fails.
 */
export async function restartConfiguredQuest(player) {
    const sommer113 = Persist.readMrsSommerConfig(113)
    const sommer114 = Persist.readMrsSommerConfig(114)
    if (!sommer113 || !sommer114) {
        throw new Error(
            'Bitte die Positionen für Frau Sommer in Raum 113 und 114 setzen.'
        )
    }
    if (sommer113.dimensionId !== sommer114.dimensionId) {
        throw new Error(
            'Die Räume 113 und 114 müssen in derselben Dimension liegen.'
        )
    }
    const zones = Persist.readEntryZones().map((entry, index) => {
        const bounds = boxOf(entry, { below: 0, above: 2 })
        if (!bounds || !entry.dimensionId) {
            throw new Error(`Bitte beide Ecken für Eingang ${index + 1} setzen.`)
        }
        return { dimensionId: entry.dimensionId, ...bounds }
    })
    await restartQuest(
        player,
        {
            dimensionId: sommer113.dimensionId,
            spawn: { 113: sommer113, 114: sommer114 },
        },
        zones
    )
}

/**
 * Validates placements, stops the old run, preserves map settings while resetting
 * progress, and starts one new run without waiting for the whole quest to finish.
 * The nearest existing Lucas is selected on entry; NPCs and prior rewards are not
 * recreated or removed by the reset. Later quest failures are reported in chat.
 * @param {import('@minecraft/server').Player} player Builder requesting the reset.
 * @param {import('./config.js').MrsSommerConfig} sommer Office placements to apply.
 * @param {import('./quest.js').QuestZone[]} zones Entrance zones to apply.
 * @returns {Promise<void>} Resolves after cleanup and registration of the new run.
 * @throws {Error} If a reset is in progress, setup is incomplete, or storage/API access fails.
 */
export async function restartQuest(player, sommer, zones) {
    if (restarting) throw new Error('Die Quest wird bereits neu gestartet.')
    if (zones.length === 0) {
        throw new Error('Bitte mindestens einen Eingang hinzufügen.')
    }
    world.getDimension(sommer.dimensionId)
    const dimensions = [...new Set(zones.map((zone) => zone.dimensionId))].map(
        (dimensionId) => world.getDimension(dimensionId)
    )
    if (
        !dimensions.some(
            (dimension) =>
                dimension.getEntities({ type: 'dhsn:ersti_coach' }).length > 0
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
        configureQuest(sommer, zones)
        initializeLucasCleanup()
        void initializeQuest().catch((error) => {
            const message = error instanceof Error ? error.message : String(error)
            console.error(`[Operation Erstsemester]: ${message}`)
            if (player.isValid) player.sendMessage(`§cQuest fehlgeschlagen: ${message}`)
        })
        player.sendMessage(
            `§aOperation Erstsemester gestartet/zurückgesetzt (${zones.length} Eingänge). Betritt einen Eingang, um zu beginnen.`
        )
    } finally {
        restarting = false
    }
}
