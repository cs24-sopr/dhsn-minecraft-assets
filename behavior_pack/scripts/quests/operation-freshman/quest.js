import {
    ItemStack,
    LocationInUnloadedChunkError,
    system,
    world,
} from '@minecraft/server'
import { onEnterTerritory } from '../../events/index.js'

import * as Dialog from './dialog.js'
import * as Persist from './persist.js'
import { questlog } from '../../questlog.js'
import * as Utils from './utils.js'
import { QuestRun } from './run.js'

/** @type {{ run: QuestRun, task: Promise<void> } | undefined} Single active run. */
let activeQuest

/**
 * Cancels and awaits the current run, including listener, form, and effect cleanup.
 * @returns {Promise<void>} Resolves when no old run can write progress anymore.
 */
export async function stopQuest() {
    const active = activeQuest
    if (!active) return
    active.run.cancel()
    await active.task.catch(() => {})
}

/**
 * A quest entry zone, independent of how its coordinates were obtained.
 * @typedef {object} QuestZone
 * @property {string} dimensionId Dimension containing the zone.
 * @property {import('@minecraft/server').Vector3} from First corner block, inclusive.
 * @property {import('@minecraft/server').Vector3} to Opposite corner block, inclusive.
 */

/**
 * Complete, validated map configuration captured at the start of one quest run.
 * Menu edits are persisted separately and affect subsequent starts only.
 * @typedef {object} QuestConfig
 * @property {Record<113 | 114, import('./persist.js').MrsHumboldtPlacement>} mrsHumboldt Office placements by room.
 * @property {QuestZone[]} zones Configured entrance volumes; at least one is required.
 */

/**
 * Runs Lucas's initial approach and one dialogue attempt inside the effect stack.
 * @param {import('@minecraft/server').Player} player Player
 * @param {import('@minecraft/server').Entity} lucas Lucas
 * @param {QuestRun} run Cancellation scope of the active quest.
 * @returns {Promise<void>} Resolves when the initial conversation closes and effects end.
 * @throws {Error} If the approach, dialogue, or an effect fails.
 */
async function sequenceInitialLucasDialog(player, lucas, run) {
    await Utils.freezeUntil(player, async () => {
        await Utils.onGround(player)
        run.check()

        return Utils.withEffectStack({
            effects: [
                (action) => Utils.invisibleUntil(player, action),
                (action) =>
                    Utils.lookAtUntil(
                        player,
                        () => lucas.getHeadLocation(),
                        action
                    ),
            ],
            action: async () => {
                run.check()
                await Promise.all([
                    Utils.hop(lucas, 0.35),
                    Utils.turnToPlayer(player, lucas, 20),
                ])
                run.check()

                // TODO better error handling
                const stopWatching = run.onCancel(Utils.cancelLucasWalks)
                try {
                    await Utils.walkTo(lucas, player, 2.5, 20 * 20).then(
                        (result) =>
                            result.expect('arrived', 'Lucas did not arrive')
                    )
                } finally {
                    stopWatching()
                }
                run.check()

                await Dialog.initialLucasDialog(player, run)
            },
        })
    })
}

/**
 * Waits for an entrance, then runs the initial approach and dialogue attempt.
 * Entrance listeners are removed on entry, disconnect, or registration failure.
 * @param {QuestConfig} config Configuration snapshot supplying the entrance zones.
 * @param {QuestRun} run Cancellation scope of the active quest.
 * @returns {Promise<void>} Resolves when the initial dialogue completes or is cancelled.
 * @throws {Error} If no player remains, zone setup fails, or the sequence fails.
 */
async function stepInitialLucasDialog(config, run) {
    /** @type {Array<() => void>} Cleanup callbacks for the entrance listeners. */
    const unsubscribers = []

    /** @returns {void} Removes each registered listener at most once. */
    function stopListening() {
        for (const unsubscribe of unsubscribers.splice(0)) unsubscribe()
    }

    /** @type {boolean} Prevents competing zone callbacks from starting another sequence. */
    let claimed = false

    /** @type {{ player: import('@minecraft/server').Player, lucas: import('@minecraft/server').Entity }} Selected participants. */
    let participants

    try {
        participants = await new Promise((resolve, reject) => {
            unsubscribers.push(
                run.onCancel(() =>
                    reject(new Error('Entrance wait cancelled.'))
                )
            )
            /**
             * Claims the first usable zone before any asynchronous dialogue work.
             * Missing coaches leave the listeners active for a later zone entry.
             * @param {import('../../events/enter-territory.js').TerritoryEvent} event Entering player.
             * @returns {void}
             */
            function onZoneEntry(event) {
                if (claimed) return
                claimed = true
                try {
                    const lucas = Utils.selectLucas(event.player)
                    if (!lucas) {
                        claimed = false
                        return
                    }
                    stopListening()
                    Utils.removeOtherLucases()
                    resolve({ player: event.player, lucas })
                } catch (error) {
                    reject(error)
                }
            }

            /** @returns {void} Rejects the entrance wait when the single player leaves. */
            function onPlayerLeave() {
                reject(new Error('Player left before entering a quest zone.'))
            }
            world.afterEvents.playerLeave.subscribe(onPlayerLeave)
            unsubscribers.push(() =>
                world.afterEvents.playerLeave.unsubscribe(onPlayerLeave)
            )
            for (const zone of config.zones) {
                unsubscribers.push(
                    onEnterTerritory(
                        {
                            dimension: zone.dimensionId,
                            from: zone.from,
                            to: zone.to,
                            interval: 1,
                        },
                        onZoneEntry
                    )
                )
            }
        })
    } finally {
        stopListening()
    }

    run.check()
    await sequenceInitialLucasDialog(
        participants.player,
        participants.lucas,
        run
    )
}

/**
 * Waits for interaction retries until Lucas's dialogue is confirmed.
 * @param {QuestRun} run Cancellation scope of the active quest.
 * @returns {Promise<void>} Resolves after dialogue completion.
 * @throws {Error} If waiting for dialogue completion fails.
 */
async function stepCompletedLucasDialog(run) {
    await Dialog.completedLucasDialog(run)
}

/**
 * Waits for the configured office chunk before reusing or spawning Frau Humboldt.
 * Resuming elsewhere on the map must not fail because the office is unloaded.
 * Cancellation is checked between retries, allowing reset/disconnect cleanup.
 * @param {import('./persist.js').MrsHumboldtPlacement} placement Saved office placement.
 * @param {QuestRun} run Cancellation scope of the active quest.
 * @returns {Promise<void>} Resolves after Frau Humboldt is available at her placement.
 * @throws {Error} If cancelled, the placement is out of bounds, or NPC setup fails.
 */
async function stepSpawnMrsHumboldt(placement, run) {
    const dimension = world.getDimension(placement.dimensionId)
    const blockPosition = {
        x: Math.floor(placement.position.x),
        y: Math.floor(placement.position.y),
        z: Math.floor(placement.position.z),
    }
    for (;;) {
        run.check()
        try {
            if (dimension.getBlock(blockPosition)) {
                Utils.spawnMrsHumboldt(placement)
                return
            }
        } catch (error) {
            if (!(error instanceof LocationInUnloadedChunkError)) throw error
        }
        await system.waitTicks(20)
    }
}

/**
 * Marks the ID handoff pending, waits for Frau Humboldt's dialogue, then delivers it.
 * The pending checkpoint allows a reload after confirmation to resume delivery.
 * If the inventory is full, the ID is dropped at the player's location.
 * @param {QuestRun} run Cancellation scope of the active quest.
 * @returns {Promise<void>} Resolves after dialogue completion and reward delivery.
 * @throws {Error} If the dialogue fails, the player leaves, the saved name is missing, or inventory or storage access fails.
 */
async function stepCompletedSummerDialog(run) {
    Persist.writeStudentIdDelivered(false)
    await Dialog.completedMrsHumboldtDialog(run)
    run.check()

    const name = Persist.readPlayerName()
    if (!name) throw new Error('Player name is missing for the student ID.')

    const player = world.getAllPlayers()[0]
    if (!player) {
        throw new Error('Player left before the student ID was delivered.')
    }

    const inventory = player.getComponent('minecraft:inventory')?.container
    if (!inventory) throw new Error('Player inventory is unavailable.')

    /** @type {ItemStack} Personalized student ID reward. */
    const studentId = new ItemStack('dhsn:studierendenausweis', 1)
    studentId.nameTag = `Studentenausweis von ${name}`

    const remainder = inventory.addItem(studentId)
    if (remainder) player.dimension.spawnItem(remainder, player.location)
    Persist.writeStudentIdDelivered(true)
}

/**
 * Resumes the single-player quest at its saved world checkpoint.
 * An absent dialogue result means Lucas has not opened his conversation yet.
 * Repeated calls share the current run instead of registering duplicate listeners
 * or questlog entries. Restarting with new settings requires stopping the old run.
 * Completed quests, including older confirmed saves without a delivery checkpoint,
 * return immediately. An explicitly pending student ID resumes its handoff.
 * @param {QuestConfig} config Complete configuration snapshot validated by the caller.
 * @returns {Promise<void>} Resolves after the implemented steps or cancellation.
 * @throws {Error} If storage, entrance monitoring, or a quest step fails.
 */
export function initializeQuest(config) {
    if (activeQuest) return activeQuest.task
    if (
        Persist.readMrsHumboldtDialogResult()?.confirmed &&
        Persist.readStudentIdDelivered() !== false
    ) {
        return Promise.resolve()
    }
    const run = new QuestRun()
    const task = runQuest(config, run).finally(() => {
        if (activeQuest?.run === run) activeQuest = undefined
    })
    activeQuest = { run, task }
    return task
}

/**
 * Executes one quest run and removes its questlog entry on every exit path.
 * @param {QuestConfig} config Map configuration captured when the run starts.
 * @param {QuestRun} run Cancellation scope for the quest's asynchronous steps.
 * @returns {Promise<void>} Resolves on completion or intentional cancellation.
 * @throws {Error} If a non-cancellation quest failure occurs.
 */
async function runQuest(config, run) {
    const firstLine = 'mit dem Ersti-Coach Lucas (mit c) gesprochen'

    const questlogEntry = questlog.createEntry({
        title: 'Operation Erstsemester',
        lines: [firstLine],
    })

    try {
        const lucasDialogResult = Persist.readLucasDialogResult()
        // Older unfinished saves have dialogue progress but no selected coach yet.
        if (
            !lucasDialogResult ||
            (!lucasDialogResult.confirmed && !Persist.readSelectedLucasId())
        ) {
            await stepInitialLucasDialog(config, run)
        }

        if (!Persist.readLucasDialogResult()?.confirmed) {
            await stepCompletedLucasDialog(run)
        }
        run.check()

        const mrsHumboldtRoom = Utils.getMrsHumboldtRoom(
            Persist.readPlayerCourse()
        )

        const secondLine = `mit Frau Humboldt sprechen (Raum ${mrsHumboldtRoom})`
        questlogEntry.lines = [`§a${firstLine}§r`, secondLine]

        if (!Persist.readMrsHumboldtDialogResult()?.confirmed) {
            await stepSpawnMrsHumboldt(config.mrsHumboldt[mrsHumboldtRoom], run)
        }
        run.check()
        if (
            !Persist.readMrsHumboldtDialogResult()?.confirmed ||
            Persist.readStudentIdDelivered() === false
        ) {
            await stepCompletedSummerDialog(run)
        }
    } catch (error) {
        if (!run.cancelled) throw error
    } finally {
        run.cancel()
        questlog.removeEntry(questlogEntry)
    }
}
