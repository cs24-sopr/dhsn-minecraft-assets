import { world } from '@minecraft/server'
import { initializeQuest, stopQuest } from './quest.js'
import { readLucasConfig, resetQuestProgress } from './persist.js'
import { removeQuestLucases } from './utils.js'

/** @type {boolean} Serializes setup resets and prevents competing automatic resumes. */
let restarting = false

/**
 * Arms interaction without resetting saved progress or opening a dialogue.
 * Captures the current Lucas placement; completed saves can resume without placement.
 * @returns {void} Later startup failures are reported in the content log.
 */
export function resumeQuest() {
    if (restarting) return
    void initializeQuest(readLucasConfig()).catch((error) => {
        console.error(`[Zahlenchaos startup]: ${String(error)}`)
    })
}

/**
 * Stops all old work before clearing all quest phases and hint usage.
 * Validates Lucas's placement before stopping the run, then removes only quest-owned coaches.
 * Other NPCs and quests' progress, map settings, and already credited ECTS remain unchanged.
 * @param {import('@minecraft/server').Player} player Builder requesting reset.
 * @returns {Promise<void>} Resolves after the new interaction run is armed.
 * @throws {Error} If placement is missing/invalid, reset overlaps, cleanup fails, or the player leaves.
 */
export async function restartQuest(player) {
    if (restarting) throw new Error('Die Quest wird bereits neu gestartet.')
    const placement = readLucasConfig()
    if (!placement) throw new Error('Bitte zuerst die Position und Blickrichtung für Lucas setzen.')
    world.getDimension(placement.dimensionId)
    restarting = true
    try {
        await stopQuest()
        if (!player.isValid) throw new Error('Der Spieler ist nicht mehr verfügbar.')
        removeQuestLucases()
        resetQuestProgress()
        void initializeQuest(placement).catch((error) => {
            console.error(`[Zahlenchaos startup]: ${String(error)}`)
        })
        player.sendMessage('§aZahlenchaos im Hörsaal zurückgesetzt. Sprich Professor Turing an.')
    } finally {
        restarting = false
    }
}
