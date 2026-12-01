import { initializeQuest, stopQuest } from './quest.js'
import { resetQuestProgress } from './persist.js'

/** @type {boolean} Serializes setup resets and prevents competing automatic resumes. */
let restarting = false

/**
 * Arms interaction without resetting saved progress or opening a dialogue.
 * No placement configuration or loaded professor is required.
 * @returns {void} Later startup failures are reported in the content log.
 */
export function resumeQuest() {
    if (restarting) return
    void initializeQuest().catch((error) => {
        console.error(`[Zahlenchaos startup]: ${String(error)}`)
    })
}

/**
 * Stops all old work before clearing all quest phases and hint usage.
 * Existing NPCs, other quest progress, and already credited ECTS remain unchanged.
 * @param {import('@minecraft/server').Player} player Builder requesting reset.
 * @returns {Promise<void>} Resolves after the new interaction run is armed.
 * @throws {Error} If reset overlaps another reset, the player leaves, or storage fails.
 */
export async function restartQuest(player) {
    if (restarting) throw new Error('Die Quest wird bereits neu gestartet.')
    restarting = true
    try {
        await stopQuest()
        if (!player.isValid) throw new Error('Der Spieler ist nicht mehr verfügbar.')
        resetQuestProgress()
        void initializeQuest().catch((error) => {
            console.error(`[Zahlenchaos startup]: ${String(error)}`)
        })
        player.sendMessage('§aZahlenchaos im Hörsaal zurückgesetzt. Sprich Professor Brenner an.')
    } finally {
        restarting = false
    }
}
