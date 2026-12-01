import { system, world } from '@minecraft/server'
import { questlog } from '../../questlog.js'
import * as Persist from './persist.js'
import { showIntroduction } from './dialog.js'
import { QuestRun } from './run.js'
import {
    hasStudentId,
    PROFESSOR_TYPE,
    restoreProfessorIdle,
    withProfessorFacingPlayer,
} from './utils.js'

/** @type {{ run: QuestRun, task: Promise<void> } | undefined} Single active world run. */
let activeQuest

/**
 * Cancels and drains queued interactions, forms, and NPC cleanup before resetting.
 * @returns {Promise<void>} Resolves after no old task can write progress.
 */
export async function stopQuest() {
    const active = activeQuest
    if (!active) return
    active.run.cancel()
    await active.task.catch(() => {})
}

/**
 * Arms NPC interaction and reconstructs the questlog from world progress.
 * Repeated initialization shares the same run. No zones or NPC placement are needed.
 * @returns {Promise<void>} Remains pending until reset or disconnect cancels the run.
 * @throws {Error} If progress cannot be read or listeners cannot be registered.
 */
export function initializeQuest() {
    if (activeQuest) return activeQuest.task
    const run = new QuestRun()
    const task = runQuest(run).finally(() => {
        if (activeQuest?.run === run) activeQuest = undefined
    })
    activeQuest = { run, task }
    return task
}

/**
 * Owns one listener set, at most one scheduled interaction, and one questlog entry.
 * Failures in individual attempts are reported and allow a later interaction retry.
 * @param {QuestRun} run Runtime cancellation scope.
 * @returns {Promise<void>} Resolves after cancellation and all attempt cleanup.
 * @throws {Error} If initialization or listener registration fails.
 */
async function runQuest(run) {
    /** @type {ReturnType<typeof questlog.createEntry> | undefined} */
    let entry
    /** @type {Promise<void> | undefined} Includes work queued with system.run. */
    let attempt
    /** @type {string | undefined} NPC currently participating in a conversation. */
    let talkingProfessorId
    /** @type {Array<() => void>} Listener cleanup, including partial registration. */
    const cleanup = []

    /** @returns {void} Creates or removes the runtime log from the saved checkpoint. */
    function refreshQuestlog() {
        const progress = Persist.readIntroResult()
        if (progress && !entry) {
            entry = questlog.createEntry({
                title: 'Zahlenchaos im Hörsaal',
                lines: ['Hilf Prof. Dr. Albert Brenner im Hörsaal (Raum 120).'],
            })
        } else if (!progress && entry) {
            questlog.removeEntry(entry)
            entry = undefined
        }
    }

    /**
     * Checks the inventory for a student ID and runs only the introduction.
     * @param {import('@minecraft/server').Player} player Interacting player.
     * @param {import('@minecraft/server').Entity} professor Target supplied by the interaction.
     * @returns {Promise<void>} Resolves when the attempt ends and visual state is restored.
     */
    async function interact(player, professor) {
        try {
            run.check()
            if (
                !player.isValid ||
                !professor.isValid ||
                player.dimension.id !== professor.dimension.id
            ) return
            if (!hasStudentId(player)) {
                player.sendMessage('§eBring bitte deinen Studentenausweis mit.')
                return
            }
            if (Persist.readIntroResult()?.accepted) {
                player.sendMessage('§eDu hast Professor Brenner bereits deine Hilfe zugesagt.')
                return
            }

            talkingProfessorId = professor.id
            await withProfessorFacingPlayer(player, professor, async () => {
                run.check()
                // Save the initial page before creating its questlog entry.
                if (!Persist.readIntroResult()) {
                    Persist.writeIntroResult({ page: 0, accepted: false })
                }
                refreshQuestlog()
                await showIntroduction(player, run)
            })
            run.check()
            refreshQuestlog()
        } catch (error) {
            if (!run.cancelled) {
                console.error(`[Zahlenchaos]: ${String(error)}`)
                if (player.isValid) {
                    player.sendMessage('§cDer Dialog konnte nicht fortgesetzt werden. Siehe Content-Log.')
                }
            }
        } finally {
            talkingProfessorId = undefined
        }
    }

    /**
     * Cancels the NPC screen and claims the lock before deferring writable work.
     * @param {import('@minecraft/server').PlayerInteractWithEntityBeforeEvent} event Interaction.
     * @returns {void}
     */
    function onProfessorInteraction(event) {
        if (event.target.typeId !== PROFESSOR_TYPE) return
        event.cancel = true
        if (run.cancelled || attempt) return
        const { player, target } = event
        attempt = new Promise((resolve) => {
            system.run(() => {
                void interact(player, target).finally(() => {
                    attempt = undefined
                    resolve()
                })
            })
        })
    }

    /**
     * Clears a visual flag saved during a former session when an NPC loads later.
     * @param {import('@minecraft/server').EntityLoadAfterEvent} event Loaded entity.
     * @returns {void}
     */
    function onEntityLoad({ entity }) {
        if (entity.id === talkingProfessorId) return
        try {
            restoreProfessorIdle(entity)
        } catch (error) {
            console.warn(`[Zahlenchaos idle cleanup]: ${String(error)}`)
        }
    }

    try {
        refreshQuestlog()
        world.afterEvents.entityLoad.subscribe(onEntityLoad)
        cleanup.push(() => world.afterEvents.entityLoad.unsubscribe(onEntityLoad))
        // Already loaded NPCs do not emit another load event after script reload.
        for (const dimensionId of ['overworld', 'nether', 'the_end']) {
            const professors = world.getDimension(dimensionId).getEntities({
                type: PROFESSOR_TYPE,
            })
            for (const professor of professors) {
                restoreProfessorIdle(professor)
            }
        }
        world.beforeEvents.playerInteractWithEntity.subscribe(
            onProfessorInteraction
        )
        cleanup.push(() =>
            world.beforeEvents.playerInteractWithEntity.unsubscribe(
                onProfessorInteraction
            )
        )
        await new Promise((resolve) => {
            cleanup.push(run.onCancel(() => resolve(undefined)))
        })
    } finally {
        run.cancel()
        for (const stop of cleanup.reverse()) {
            try {
                stop()
            } catch (error) {
                console.error(`[Zahlenchaos cleanup]: ${String(error)}`)
            }
        }
        await attempt
        if (entry) questlog.removeEntry(entry)
    }
}
