import { system, world } from '@minecraft/server'
import { resumeQuest } from './control.js'
import { stopQuest } from './quest.js'
import './setup.js'

/** @type {string | undefined} Runtime session identity, never saved as progress. */
let scheduledPlayerId
/** @type {number} Invalidates queued starts on disconnect. */
let sessionGeneration = 0
/** @type {Promise<void>} Prior session cleanup awaited before resuming. */
let shutdown = Promise.resolve()

/**
 * Schedules one resume per session after disconnect cleanup has drained.
 * @param {import('@minecraft/server').Player} player Joining player.
 * @returns {void}
 */
function scheduleResume(player) {
    if (scheduledPlayerId === player.id) return
    scheduledPlayerId = player.id
    const generation = sessionGeneration
    system.run(() => {
        void resumeAfterCleanup(player, generation)
    })
}

/**
 * Prevents an old join callback from resuming a departed session.
 * @param {import('@minecraft/server').Player} player Joining player.
 * @param {number} generation Session generation captured when queued.
 * @returns {Promise<void>} Resolves after resume or session expiry.
 */
async function resumeAfterCleanup(player, generation) {
    try {
        await shutdown
        if (generation !== sessionGeneration || !player.isValid) return
        resumeQuest()
    } catch (error) {
        console.warn(`[Zahlenchaos startup skipped]: ${String(error)}`)
    }
}

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (initialSpawn) scheduleResume(player)
})

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    if (playerId !== scheduledPlayerId) return
    scheduledPlayerId = undefined
    sessionGeneration += 1
    shutdown = stopQuest()
})

system.run(() => {
    const player = world.getAllPlayers()[0]
    if (player) scheduleResume(player)
})
