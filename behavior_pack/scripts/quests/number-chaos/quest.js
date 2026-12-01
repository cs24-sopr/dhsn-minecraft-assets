import { system, world } from '@minecraft/server'
import { questlog } from '../../questlog.js'
import * as Persist from './persist.js'
import { showIntroduction, showLucasHint, showMathTask } from './dialog.js'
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
 * Routes Lucas to this quest only while its accepted task is active and unsolved.
 * Operation Erstsemester uses the same predicate to yield its retry interaction,
 * independent of listener registration order. This does not inspect its progress.
 * @param {import('@minecraft/server').Player} player Interacting player.
 * @returns {boolean} Whether the active Number Chaos run owns Lucas's interaction.
 * Storage failures are reported and leave other Lucas interactions available.
 */
export function canOfferLucasHint(player) {
    if (!activeQuest || activeQuest.run.cancelled) return false
    try {
        return (
            hasStudentId(player) &&
            Persist.readIntroResult()?.accepted === true &&
            !Persist.readTaskResult()?.solved
        )
    } catch (error) {
        console.warn(`[Zahlenchaos hint routing]: ${String(error)}`)
        return false
    }
}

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
        const task = Persist.readTaskResult()
        if (progress && !entry) {
            entry = questlog.createEntry({
                title: 'Zahlenchaos im Hörsaal',
                lines: ['Hilf Prof. Dr. Albert Brenner im Hörsaal (Raum 120).'],
            })
        } else if (!progress && entry) {
            questlog.removeEntry(entry)
            entry = undefined
        }
        if (entry) {
            const objective = task?.solved
                ? 'Aufgabe gelöst. Sprich mit Prof. Dr. Albert Brenner.'
                : progress?.accepted
                  ? 'Berechne die benötigten Sitzreihen für Professor Brenner (Raum 120).'
                  : 'Hilf Prof. Dr. Albert Brenner im Hörsaal (Raum 120).'
            entry.lines = task?.hintUsed
                ? [objective, 'Hinweis von Lucas genutzt.']
                : [objective]
        }
    }

    /**
     * Checks the student ID and routes Brenner's task or Lucas's hint dialogue.
     * @param {import('@minecraft/server').Player} player Interacting player.
     * @param {import('@minecraft/server').Entity} npc Target supplied by the interaction.
     * @returns {Promise<void>} Resolves when the attempt ends and visual state is restored.
     */
    async function interact(player, npc) {
        try {
            run.check()
            if (
                !player.isValid ||
                !npc.isValid ||
                player.dimension.id !== npc.dimension.id
            ) return
            if (!hasStudentId(player)) {
                player.sendMessage('§eBring bitte deinen Studentenausweis mit.')
                return
            }
            if (npc.typeId === 'dhsn:ersti_coach') {
                if (canOfferLucasHint(player)) await showLucasHint(player, run)
                run.check()
                refreshQuestlog()
                return
            }
            if (Persist.readTaskResult()?.solved) {
                player.sendMessage('§eDu hast Professor Brenners Aufgabe bereits gelöst.')
                return
            }

            talkingProfessorId = npc.id
            await withProfessorFacingPlayer(player, npc, async () => {
                run.check()
                // Save the initial page before creating its questlog entry.
                if (!Persist.readIntroResult()) {
                    Persist.writeIntroResult({ page: 0, accepted: false })
                }
                refreshQuestlog()
                if (!Persist.readIntroResult()?.accepted) {
                    await showIntroduction(player, run)
                    // Allow the closed introduction screen to leave before the next form.
                    await system.waitTicks(1)
                }
                run.check()
                refreshQuestlog()
                if (Persist.readIntroResult()?.accepted) {
                    await showMathTask(player, run)
                }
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
     * Routes existing Brenner/Lucas NPCs and claims one shared attempt lock.
     * @param {import('@minecraft/server').PlayerInteractWithEntityBeforeEvent} event Interaction.
     * @returns {void}
     */
    function onNpcInteraction(event) {
        if (event.cancel || run.cancelled) return
        if (event.target.typeId !== PROFESSOR_TYPE) {
            if (
                event.target.typeId !== 'dhsn:ersti_coach' ||
                !canOfferLucasHint(event.player)
            ) return
        }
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
            onNpcInteraction
        )
        cleanup.push(() =>
            world.beforeEvents.playerInteractWithEntity.unsubscribe(
                onNpcInteraction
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
