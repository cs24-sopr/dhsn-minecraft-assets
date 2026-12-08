import { system, world } from '@minecraft/server'
import { afterMapCleanup } from '../../util/storage.js'
import { readState as readAwakeningState } from '../awakening-state.js'
import { resetLucasAfterMapCleanup, resumeConfiguredQuest } from './control.js'
import { stopQuest } from './quest.js'

afterMapCleanup(resetLucasAfterMapCleanup)

/** @type {string | undefined} Player with a startup check queued. */
let scheduledPlayerId

/** @type {number} Invalidates queued starts when the player leaves. */
let sessionGeneration = 0

/** @type {Promise<void>} Cleanup that must finish before the next join resumes. */
let shutdown = Promise.resolve()

/**
 * Schedules startup after the portal, on join, or after a script reload.
 * Invalid or unfinished map setup stays inactive and is reported in the content log.
 * A later join or the menu's start/reset action can retry after setup is corrected.
 * @param {import('@minecraft/server').Player} player Player to check.
 * @returns {void}
 */
export function scheduleResume(player) {
    if (scheduledPlayerId === player.id) return
    scheduledPlayerId = player.id
    const generation = sessionGeneration
    system.run(() => {
        void resumeAfterCleanup(player, generation)
    })
}

/**
 * Waits for disconnect cleanup before reading settings and starting the next run.
 * Reports errors without opening forms. Recovery of a previously requested reset
 * can already have advanced its durable checkpoints before a later step fails.
 * @param {import('@minecraft/server').Player} player Player to check.
 * @param {number} generation Session generation captured when this start was queued.
 * @returns {Promise<void>} Resolves after startup is attempted or the session expires.
 */
async function resumeAfterCleanup(player, generation) {
    try {
        await shutdown
        if (generation !== sessionGeneration || !player.isValid) return
        const awakeningComplete = readAwakeningState(player.id)?.step === 'done'
        resumeConfiguredQuest(player, awakeningComplete)
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        console.warn(`[Operation Erstsemester startup skipped]: ${message}`)
    } finally {
        if (generation === sessionGeneration) scheduledPlayerId = undefined
    }
}

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (initialSpawn) scheduleResume(player)
})

// The world is single-player. This also stops a run started from the setup menu.
world.afterEvents.playerLeave.subscribe(() => {
    scheduledPlayerId = undefined
    sessionGeneration += 1
    shutdown = stopQuest()
})

// Also covers script reloads when the player is already in the world.
system.run(() => {
    const player = world.getAllPlayers()[0]
    if (player) scheduleResume(player)
})
