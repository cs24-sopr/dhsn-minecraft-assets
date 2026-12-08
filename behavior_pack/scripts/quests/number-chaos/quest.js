import { system, world } from '@minecraft/server'
import { questlog } from '../../questlog.js'
import { addEcts, getEcts, MAX_ECTS } from '../../ects.js'
import * as Persist from './persist.js'
import {
    showFinalDialog,
    showIntroduction,
    showLucasHint,
    showMathTask,
    showMissingStudentIdDialog,
} from './dialog.js'
import { QuestRun } from './run.js'
import {
    hasStudentId,
    isQuestLucas,
    PROFESSOR_TYPE,
    removeQuestLucases,
    restoreProfessorIdle,
    spawnQuestLucas,
    withProfessorFacingPlayer,
} from './utils.js'

/** @type {{ run: QuestRun, task: Promise<void> } | undefined} Single active world run. */
let activeQuest

/**
 * ECTS of the quest (story team, dhsn-minecraft-assets#193, docs/Ects.md): 10, minus 2 for Lucas's hint and
 * minus 1 per wrong answer (at most 3), so 5 to 10.
 */
const ECTS_MAX = 10
const ECTS_MIN = 5
const ECTS_HINT_COST = 2
const ECTS_MISTAKE_CAP = 3

/**
 * Reads the quest reward after validating the saved solution checkpoint.
 * @returns {number} ECTS reward, before the shared total cap.
 * @throws {Error} If the task is not solved or storage fails.
 */
function readRewardAmount() {
    const task = Persist.readTaskResult()
    if (!task?.solved) throw new Error('Die Aufgabe ist noch nicht gelöst.')
    const hint = task.hintUsed ? ECTS_HINT_COST : 0
    const mistakes = Math.min(task.mistakes ?? 0, ECTS_MISTAKE_CAP)
    return Math.max(ECTS_MIN, ECTS_MAX - hint - mistakes)
}

/**
 * Uses the same reward pattern as housing and Schaltalgebra: compare the shared
 * ECTS balance before and after addEcts, including display failures after credit.
 * Completion is saved only after credit succeeds or the balance is already full.
 * Both writes run in one tick. As in those quests, a failing completion write
 * after successful credit can cause another award on retry.
 * @param {import('@minecraft/server').Player} player Recipient of the earned reward.
 * @param {QuestRun} run Active cancellation scope.
 * @returns {void} Does nothing unless final confirmation is pending completion.
 * @throws {Error} If cancelled, progress is inconsistent, or durable storage fails.
 */
function finishConfirmedQuest(player, run) {
    run.check()
    const final = Persist.readFinalResult()
    if (!final?.confirmed || final.completed) return
    if (!player.isValid || !Persist.readIntroResult()?.accepted) {
        throw new Error('Die Belohnung kann noch nicht übergeben werden.')
    }
    const amount = readRewardAmount()
    const before = getEcts(player)
    try {
        addEcts(player, amount)
    } catch (error) {
        console.warn(`[Zahlenchaos reward]: ${String(error)}`)
    }
    if (!(getEcts(player) > before || before >= MAX_ECTS)) {
        console.warn('[Zahlenchaos reward]: ECTS nicht verbucht; Übergabe bleibt ausstehend.')
        return
    }
    Persist.writeFinalResult({ page: 2, confirmed: true, completed: true })
}

/**
 * Routes Lucas to this quest only while its accepted task is active and unsolved.
 * @param {import('@minecraft/server').Player} player Interacting player.
 * @param {import('@minecraft/server').Entity} npc Coach supplied by the interaction.
 * @returns {boolean} Whether the active Number Chaos run owns Lucas's interaction.
 * Storage failures are reported and leave other Lucas interactions available.
 */
function canOfferLucasHint(player, npc) {
    if (!activeQuest || activeQuest.run.cancelled) return false
    try {
        return (
            isQuestLucas(npc) &&
            npc.id === Persist.readLucasId() &&
            hasStudentId(player) &&
            Persist.readIntroResult()?.accepted === true &&
            !Persist.readFinalResult()?.completed &&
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
 * Repeated initialization shares the same run and its Lucas placement snapshot.
 * @param {Persist.LucasPlacement} [placement] Saved configuration captured at join/reset.
 * @returns {Promise<void>} Remains pending until reset or disconnect cancels the run.
 * @throws {Error} If progress cannot be read or listeners cannot be registered.
 */
export function initializeQuest(placement) {
    if (activeQuest) return activeQuest.task
    const run = new QuestRun()
    const task = runQuest(run, placement).finally(() => {
        if (activeQuest?.run === run) activeQuest = undefined
    })
    activeQuest = { run, task }
    return task
}

/**
 * Owns one listener set, at most one scheduled interaction, and one questlog entry.
 * Failures in individual attempts are reported and allow a later interaction retry.
 * @param {QuestRun} run Runtime cancellation scope.
 * @param {Persist.LucasPlacement} [placement] Independent placement snapshot for this run.
 * @returns {Promise<void>} Resolves after cancellation and all attempt cleanup.
 * @throws {Error} If initialization or listener registration fails.
 */
async function runQuest(run, placement) {
    /** @type {ReturnType<typeof questlog.createEntry> | undefined} */
    let entry
    /** @type {Promise<void> | undefined} Includes work queued with system.run. */
    let attempt
    /** @type {string | undefined} NPC currently participating in a conversation. */
    let talkingProfessorId
    /** @type {Array<() => void>} Listener cleanup, including partial registration. */
    const cleanup = []

    /** @type {import('@minecraft/server').Entity | undefined} Reused or newly spawned quest coach. */
    let lucas
    /** @type {boolean} Whether inactive progress has already removed all loaded quest coaches. */
    let lucasRemoved = false
    /** @type {string | undefined} Last lifecycle error, to avoid repeating the same warning each second. */
    let lucasError

    /**
     * Keeps one quest coach from acceptance until completion without blocking dialogue on chunks.
     * Uses this run's placement; menu changes take effect after a later reset or join.
     * @returns {void} Unloaded spawn positions are retried by the lifecycle interval.
     * @throws {Error} If progress, placement, entity operations, or world storage fail.
     */
    function synchronizeLucas() {
        run.check()
        const accepted = Persist.readIntroResult()?.accepted
        const completed = Persist.readFinalResult()?.completed
        if (!accepted || completed) {
            if (!lucasRemoved) {
                removeQuestLucases()
                Persist.writeLucasId(undefined)
                lucas = undefined
                lucasRemoved = true
            }
            return
        }
        lucasRemoved = false
        if (!placement) {
            throw new Error('Bitte die Position für Lucas setzen und die Welt erneut betreten.')
        }
        if (!lucas?.isValid) {
            removeQuestLucases(Persist.readLucasId())
            lucas = spawnQuestLucas(placement)
        }
    }

    /**
     * Reports lifecycle failures separately so completed rewards and questlog cleanup stay completed.
     * @returns {void} Failed spawning/removal is retried while this run remains active.
     */
    function refreshLucas() {
        if (run.cancelled) return
        try {
            synchronizeLucas()
            lucasError = undefined
        } catch (error) {
            const message = String(error)
            if (message !== lucasError) console.warn(`[Zahlenchaos Lucas]: ${message}`)
            lucasError = message
        }
    }

    /** @returns {void} Shows the runtime log only for accepted, unfinished quests. */
    function refreshQuestlog() {
        const progress = Persist.readIntroResult()
        const task = Persist.readTaskResult()
        const final = Persist.readFinalResult()
        if (progress?.accepted && !final?.completed && !entry) {
            entry = questlog.createEntry({
                title: 'Zahlenchaos im Hörsaal',
                lines: ['Hilf Prof. Dr. Alan Turing im Hörsaal (Raum 120).'],
            })
        } else if ((!progress?.accepted || final?.completed) && entry) {
            questlog.removeEntry(entry)
            entry = undefined
        }
        if (entry) {
            const objective = task?.solved
                ? 'Aufgabe gelöst. Sprich mit Prof. Dr. Alan Turing.'
                : 'Berechne die benötigten Sitzreihen für Professor Turing (Raum 120).'
            entry.lines = task?.hintUsed
                ? [objective, 'Hinweis von Lucas genutzt.']
                : [objective]
        }
    }

    /**
     * Checks the student ID and routes introduction, task, final dialogue, or hint.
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
            if (npc.typeId === PROFESSOR_TYPE && Persist.readFinalResult()?.completed) {
                player.sendMessage('§eVielen Dank noch einmal für deine Hilfe bei der Berechnung!')
                return
            }
            if (!hasStudentId(player)) {
                if (npc.typeId !== PROFESSOR_TYPE) return
                talkingProfessorId = npc.id
                await withProfessorFacingPlayer(player, npc, () =>
                    showMissingStudentIdDialog(player, run)
                )
                return
            }
            if (isQuestLucas(npc)) {
                if (canOfferLucasHint(player, npc)) await showLucasHint(player, run)
                run.check()
                refreshQuestlog()
                return
            }
            if (npc.typeId !== PROFESSOR_TYPE) return
            talkingProfessorId = npc.id
            await withProfessorFacingPlayer(player, npc, async () => {
                run.check()
                if (!Persist.readIntroResult()?.accepted) {
                    if (!placement) {
                        player.sendMessage('§cBitte zuerst Lucas im Quest-Setup konfigurieren und die Quest zurücksetzen oder die Welt erneut betreten.')
                        return
                    }
                    world.getDimension(placement.dimensionId)
                }
                // Save the introduction page; the questlog stays hidden until acceptance.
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
                refreshLucas()
                if (
                    Persist.readIntroResult()?.accepted &&
                    !Persist.readTaskResult()?.solved
                ) {
                    await showMathTask(player, run)
                    await system.waitTicks(1)
                    run.check()
                }
                refreshQuestlog()
                if (Persist.readTaskResult()?.solved) {
                    await showFinalDialog(player, run, readRewardAmount())
                    run.check()
                    finishConfirmedQuest(player, run)
                    refreshLucas()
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
     * Routes Turing and only the quest-owned Lucas, claiming one shared attempt lock.
     * @param {import('@minecraft/server').PlayerInteractWithEntityBeforeEvent} event Interaction.
     * @returns {void}
     */
    function onNpcInteraction(event) {
        if (event.cancel || run.cancelled) return
        if (event.target.typeId !== PROFESSOR_TYPE) {
            if (!isQuestLucas(event.target)) return
            event.cancel = true
            if (!canOfferLucasHint(event.player, event.target)) return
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
     * Removes stale quest coaches on chunk load and restores the professor's visual state.
     * @param {import('@minecraft/server').EntityLoadAfterEvent} event Loaded entity.
     * @returns {void}
     */
    function onEntityLoad({ entity }) {
        if (run.cancelled) return
        if (entity.id === talkingProfessorId) return
        try {
            if (isQuestLucas(entity)) {
                if (
                    !Persist.readIntroResult()?.accepted ||
                    Persist.readFinalResult()?.completed ||
                    entity.id !== Persist.readLucasId()
                ) entity.remove()
                return
            }
            restoreProfessorIdle(entity)
        } catch (error) {
            console.warn(`[Zahlenchaos NPC cleanup]: ${String(error)}`)
        }
    }

    try {
        refreshQuestlog()
        // A confirmed final page may have been saved before reward delivery stopped.
        // Resume that handoff without requiring Turing's chunk or replaying dialogue.
        const player = world.getAllPlayers()[0]
        if (player) {
            finishConfirmedQuest(player, run)
            refreshQuestlog()
        }
        world.afterEvents.entityLoad.subscribe(onEntityLoad)
        cleanup.push(() => world.afterEvents.entityLoad.unsubscribe(onEntityLoad))
        refreshLucas()
        const lucasInterval = system.runInterval(refreshLucas, 20)
        cleanup.push(() => system.clearRun(lucasInterval))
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
