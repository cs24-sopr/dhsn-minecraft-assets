import {
    CustomForm,
    ObservableBoolean,
    ObservableString,
} from '@minecraft/server-ui'
import * as Persist from './persist.js'

/**
 *
 * @param {string} text Text to highlight
 * @returns {string}
 */
function highlight(text) {
    return `§6${text}§r`
}

/**
 * Explains the missing student ID without creating or changing quest progress.
 * Cancellation closes the form; ordinary closure uses its built-in close control.
 * @param {import('@minecraft/server').Player} player Player speaking to Brenner.
 * @param {import('./run.js').QuestRun} run Active cancellation scope.
 * @returns {Promise<void>} Resolves after the reminder is closed.
 * @throws {Error} If cancelled, the player is unavailable, or the form fails.
 */
export async function showMissingStudentIdDialog(player, run) {
    run.check()
    if (!player.isValid) throw new Error('Player is no longer available.')
    const form = new CustomForm(player, 'Prof. Dr. Brenner')
    form.divider()
        .label(
            `Halt, halt! Diese Quest ist leider noch nichts für dich. Dafür brauchst du erst deinen Studentenausweis! Also auf zur Studienorganisation in ${highlight('Raum 113/114')}`
        )
        .divider()

    const stopWatching = run.onCancel(() => {
        if (form.isShowing()) form.close()
    })
    try {
        await form.show()
        run.check()
    } finally {
        stopWatching()
        if (form.isShowing()) form.close()
    }
}

/** @type {string[]} Introduction followed by the farewell after declining. */
const introPages = [
    'Guten Tag! Ein neues Gesicht an unserer Hochschule! Ich bin Prof. Dr. Albert Brenner. Bitte entschuldigen Sie das Durcheinander hier.',
    'Ich arbeite gerade an einer kleinen Rechnung. Eigentlich ist sie ganz einfach, doch bei all den anderen Aufgaben verliere ich heute den Überblick.',
    'Könnten Sie mich bei dieser Berechnung unterstützen?',
    'Das verstehe ich. Dann kümmere ich mich vorerst selbst darum. Falls Sie später doch helfen möchten, sprechen Sie mich einfach wieder an. Auf Wiedersehen!',
]

/**
 * Shows the introduction at its world checkpoint using one updating form.
 * Closing resumes the last page; declining clears it before showing the farewell.
 * Accepting is saved before closing and is the handoff to phase 2.
 * Cancellation closes the form and prevents stale callbacks from writing progress.
 * @param {import('@minecraft/server').Player} player Interacting player.
 * @param {import('./run.js').QuestRun} run Active cancellation scope.
 * @returns {Promise<'accepted' | 'declined' | 'closed'>} Explicit choice or ordinary closure.
 * @throws {Error} If cancelled, storage fails, or the form cannot be displayed.
 */
export async function showIntroduction(player, run) {
    run.check()
    if (!player.isValid) throw new Error('Player is no longer available.')
    const saved = Persist.readIntroResult()
    if (saved?.accepted) return 'accepted'

    let page = saved?.page ?? 0
    /** @type {'accepted' | 'declined' | 'closed'} */
    let result = 'closed'
    /** @type {unknown} Callback failure forwarded after closing the form. */
    let failure
    const text = new ObservableString(introPages[page])
    const previousDisabled = new ObservableBoolean(page === 0)
    const nextVisible = new ObservableBoolean(page < 2)
    const choiceVisible = new ObservableBoolean(page === 2)
    const farewellVisible = new ObservableBoolean(false)
    const form = new CustomForm(player, 'Prof. Dr. Brenner')

    /** @returns {void} Updates controls and saves only unfinished introduction pages. */
    function updatePage() {
        text.setData(introPages[page])
        previousDisabled.setData(page === 0 || page === 3)
        nextVisible.setData(page < 2)
        choiceVisible.setData(page === 2)
        farewellVisible.setData(page === 3)
        if (page < 3) Persist.writeIntroResult({ page, accepted: false })
    }

    /**
     * Guards UI callbacks and forwards their failures to the awaiting quest step.
     * @param {() => void} action Navigation or decision to perform.
     * @returns {void}
     */
    function act(action) {
        if (
            run.cancelled ||
            result === 'accepted' ||
            !player.isValid ||
            !form.isShowing()
        )
            return
        try {
            action()
        } catch (error) {
            failure = error
            form.close()
        }
    }

    form.divider()
        .label(text)
        .divider()
        .button(
            'Zurück',
            () =>
                act(() => {
                    if (page > 0 && page < 3) {
                        page--
                        updatePage()
                    }
                }),
            { disabled: previousDisabled }
        )
        .button(
            'Weiter',
            () =>
                act(() => {
                    if (page < 2) {
                        page++
                        updatePage()
                    }
                }),
            { visible: nextVisible }
        )
        .button(
            'Ich helfe Ihnen gerne.',
            () =>
                act(() => {
                    if (page !== 2) return
                    Persist.writeIntroResult({ page, accepted: true })
                    result = 'accepted'
                    form.close()
                }),
            { visible: choiceVisible }
        )
        .button(
            'Vielleicht später.',
            () =>
                act(() => {
                    if (page !== 2) return
                    Persist.resetQuestProgress()
                    result = 'declined'
                    page = 3
                    updatePage()
                }),
            { visible: choiceVisible }
        )
        .button('Auf Wiedersehen', () => act(() => form.close()), {
            visible: farewellVisible,
        })

    const stopWatching = run.onCancel(() => {
        if (form.isShowing()) form.close()
    })
    try {
        updatePage()
        await form.show()
        run.check()
        if (failure) throw failure
        return result
    } finally {
        stopWatching()
        if (form.isShowing()) form.close()
    }
}

/** @type {string} Problem remains visible beside the phase 2 answer field. */
const mathProblem =
    'Für die nächste Vorlesung benötigen 90 Studierende einen Sitzplatz. Zusätzlich sind 6 Reserveplätze vorgesehen. In jede Sitzreihe passen 12 Personen. Wie viele Sitzreihen werden mindestens benötigt?'

/**
 * Explains the problem and accepts whole-number answers in one updating form.
 * Incorrect answers keep the problem visible. Only submitted correct input saves
 * the solved checkpoint; unsubmitted input stays local to this form attempt.
 * Closing resumes the saved page on the next professor interaction. Cancellation
 * closes the form and prevents callbacks from updating the world after reset.
 * @param {import('@minecraft/server').Player} player Interacting player.
 * @param {import('./run.js').QuestRun} run Active cancellation scope.
 * @returns {Promise<void>} Resolves after closing or a correct submission.
 * @throws {Error} If cancelled, progress is unavailable, or storage/forms fail.
 */
export async function showMathTask(player, run) {
    run.check()
    if (!player.isValid) throw new Error('Player is no longer available.')
    if (!Persist.readIntroResult()?.accepted) {
        throw new Error('Das Hilfsangebot wurde noch nicht angenommen.')
    }
    const saved = Persist.readTaskResult()
    if (saved?.solved) return

    let page = saved?.page ?? 0
    let solved = false
    /** @type {unknown} Callback failure forwarded after closing. */
    let failure
    const text = new ObservableString('')
    const answer = new ObservableString('', { clientWritable: true })
    const feedback = new ObservableString('')
    const inputVisible = new ObservableBoolean(page === 1)
    const explanationVisible = new ObservableBoolean(page === 0)
    const form = new CustomForm(player, 'Prof. Dr. Brenner')

    /**
     * Saves the task page while retaining the world's durable hint and solution flags.
     * @returns {void}
     * @throws {Error} If reading or writing the checkpoint fails.
     */
    function savePage() {
        const progress = Persist.readTaskResult()
        Persist.writeTaskResult({
            page,
            hintUsed: progress?.hintUsed ?? false,
            solved: progress?.solved ?? false,
        })
    }

    /** @returns {void} Displays the explanation or the problem beside the answer input. */
    function updatePage() {
        text.setData(
            page === 0
                ? 'Danke für Ihre Unterstützung! Für meine nächste Vorlesung erwarte ich eine größere Gruppe. Ich muss die nötige Anzahl an Sitzreihen vorbereiten, komme heute aber bei meiner Rechnung nicht weiter.'
                : mathProblem
        )
        inputVisible.setData(page === 1)
        explanationVisible.setData(page === 0)
        savePage()
    }

    /**
     * Guards callbacks and forwards failures through the awaited form step.
     * @param {() => void} action Navigation or answer submission.
     * @returns {void}
     */
    function act(action) {
        if (run.cancelled || solved || !player.isValid || !form.isShowing())
            return
        try {
            action()
        } catch (error) {
            failure = error
            if (form.isShowing()) form.close()
        }
    }

    /** @returns {void} Validates the complete input without evaluating expressions. */
    function submitAnswer() {
        if (page !== 1) return
        const value = answer.getData().trim()
        if (!/^[0-9]+$/.test(value)) {
            feedback.setData(
                'Bitte geben Sie die Anzahl der Reihen als ganze Zahl ein.'
            )
            return
        }
        if (Number(value) !== 8) {
            feedback.setData(
                'Das passt noch nicht. Berücksichtigen Sie auch die sechs Reserveplätze und versuchen Sie es erneut.'
            )
            return
        }
        const progress = Persist.readTaskResult()
        Persist.writeTaskResult({
            page: 1,
            hintUsed: progress?.hintUsed ?? false,
            solved: true,
        })
        solved = true
        form.close()
    }

    form.divider()
        .label(text)
        .textField('Anzahl der Sitzreihen', answer, {
            visible: inputVisible,
            description: feedback,
        })
        .label(
            'Brauchst du einen Hinweis? Schließe diesen Dialog und sprich Lucas im Raum an. Danach kannst du hier weiterrechnen.',
            { visible: inputVisible }
        )
        .divider()
        .button(
            'Zur Aufgabe',
            () =>
                act(() => {
                    if (page !== 0) return
                    page = 1
                    updatePage()
                }),
            { visible: explanationVisible }
        )
        .button(
            'Erklärung noch einmal',
            () =>
                act(() => {
                    if (page !== 1) return
                    page = 0
                    updatePage()
                }),
            { visible: inputVisible }
        )
        .button('Antwort prüfen', () => act(submitAnswer), {
            visible: inputVisible,
        })

    const stopWatching = run.onCancel(() => {
        if (form.isShowing()) form.close()
    })
    try {
        updatePage()
        await form.show()
        run.check()
        if (failure) throw failure
    } finally {
        stopWatching()
        if (form.isShowing()) form.close()
    }
}

/**
 * Offers Lucas's separate hint dialogue only during the accepted, unsolved task.
 * Opening or closing the offer does not consume the hint. Explicitly requesting
 * it saves hintUsed before revealing it, so reloads cannot restore the full reward.
 * A previously requested hint can be viewed again without another penalty.
 * @param {import('@minecraft/server').Player} player Player interacting with Lucas.
 * @param {import('./run.js').QuestRun} run Active cancellation scope.
 * @returns {Promise<void>} Resolves after the offer or hint is closed.
 * @throws {Error} If cancelled, the task is unavailable, or storage/forms fail.
 */
export async function showLucasHint(player, run) {
    run.check()
    if (!player.isValid) throw new Error('Player is no longer available.')
    const saved = Persist.readTaskResult()
    if (!Persist.readIntroResult()?.accepted || saved?.solved) return

    let revealed = saved?.hintUsed ?? false
    /** @type {unknown} Callback failure forwarded after closing. */
    let failure
    const hintText =
        'Zähle zuerst alle benötigten Plätze zusammen: die 90 für die Studierenden und die 6 als Reserve. Überlege dann, wie du diese Plätze auf Reihen mit jeweils 12 Sitzen verteilst. Gesucht ist die Anzahl der Reihen, nicht die Anzahl der Plätze.'
    const text = new ObservableString(
        revealed
            ? hintText
            : 'Du rechnest an Professor Brenners Aufgabe? Ich kann dir einen Tipp geben. Wenn du meine Hilfe nutzt, erhältst du für diese Quest weniger ECTS. Möchtest du den Hinweis trotzdem sehen?'
    )
    const offerVisible = new ObservableBoolean(!revealed)
    const form = new CustomForm(player, 'Lucas (mit c)')

    /** @returns {void} Saves hint usage only on an explicit request, then reveals it. */
    function revealHint() {
        if (run.cancelled || revealed || !player.isValid || !form.isShowing())
            return
        try {
            const progress = Persist.readTaskResult()
            if (!Persist.readIntroResult()?.accepted || progress?.solved) {
                form.close()
                return
            }
            Persist.writeTaskResult({
                page: progress?.page ?? 0,
                hintUsed: true,
                solved: false,
            })
            revealed = true
            text.setData(hintText)
            offerVisible.setData(false)
        } catch (error) {
            failure = error
            if (form.isShowing()) form.close()
        }
    }

    form.divider()
        .label(text)
        .divider()
        .button('Hinweis ansehen (weniger ECTS)', revealHint, {
            visible: offerVisible,
        })

    const stopWatching = run.onCancel(() => {
        if (form.isShowing()) form.close()
    })
    try {
        await form.show()
        run.check()
        if (failure) throw failure
    } finally {
        stopWatching()
        if (form.isShowing()) form.close()
    }
}

/** @type {string[]} Brenner's final conversation after a correct submission. */
const finalPages = [
    'Genau, acht Reihen! Sie haben mir sehr geholfen. Schön zu sehen, wie gut sich unsere neuen Studierenden schon zurechtfinden. Vielen Dank!',
    'Solche Rechnungen tauchen im Hochschulalltag immer wieder auf. Behalten Sie diesen Blick für praktische Mathematik auch für Ihr weiteres Studium bei.',
    'Damit sind wir hier fertig. Ich wünsche Ihnen viel Freude bei Ihren weiteren Entdeckungen auf dem Campus!',
]

/**
 * Resumes the thank-you conversation and confirms its final page before delivery.
 * Closing with the built-in close control saves the current page without awarding.
 * Cancellation closes the form and prevents stale progress writes after reset.
 * @param {import('@minecraft/server').Player} player Player speaking to Brenner.
 * @param {import('./run.js').QuestRun} run Active cancellation scope.
 * @param {number} rewardAmount ECTS selected from the durable hint checkpoint.
 * @returns {Promise<void>} Resolves after closing or explicitly confirming the final page.
 * @throws {Error} If cancelled, prerequisites are inconsistent, or storage/forms fail.
 */
export async function showFinalDialog(player, run, rewardAmount) {
    run.check()
    if (!player.isValid) throw new Error('Player is no longer available.')
    if (
        !Persist.readIntroResult()?.accepted ||
        !Persist.readTaskResult()?.solved
    ) {
        throw new Error('Die Aufgabe ist noch nicht gelöst.')
    }
    const saved = Persist.readFinalResult()
    if (saved?.confirmed) return

    let page = saved?.page ?? 0
    let confirmed = false
    /** @type {unknown} Callback failure forwarded after closing. */
    let failure
    const text = new ObservableString(finalPages[page])
    const previousDisabled = new ObservableBoolean(page === 0)
    const nextLabel = new ObservableString('Weiter')
    const rewardVisible = new ObservableBoolean(page === 2)
    const form = new CustomForm(player, 'Prof. Dr. Brenner')

    /** @returns {void} Persists navigation without marking reward delivery complete. */
    function updatePage() {
        text.setData(finalPages[page])
        previousDisabled.setData(page === 0)
        nextLabel.setData(page === 2 ? 'Abschließen' : 'Weiter')
        rewardVisible.setData(page === 2)
        Persist.writeFinalResult({ page, confirmed: false, completed: false })
    }

    /**
     * Guards navigation and final confirmation while the form is open.
     * @param {() => void} action Navigation or confirmation callback.
     * @returns {void}
     */
    function act(action) {
        if (run.cancelled || confirmed || !player.isValid || !form.isShowing())
            return
        try {
            action()
        } catch (error) {
            failure = error
            if (form.isShowing()) form.close()
        }
    }

    form.divider()
        .label(text)
        .label(`Belohnung: ${rewardAmount} ECTS`, { visible: rewardVisible })
        .divider()
        .button(
            'Zurück',
            () =>
                act(() => {
                    if (page === 0) return
                    page--
                    updatePage()
                }),
            { disabled: previousDisabled }
        )
        .button(nextLabel, () =>
            act(() => {
                if (page < 2) {
                    page++
                    updatePage()
                    return
                }
                Persist.writeFinalResult({
                    page,
                    confirmed: true,
                    completed: false,
                })
                confirmed = true
                form.close()
            })
        )

    const stopWatching = run.onCancel(() => {
        if (form.isShowing()) form.close()
    })
    try {
        updatePage()
        await form.show()
        run.check()
        if (failure) throw failure
    } finally {
        stopWatching()
        if (form.isShowing()) form.close()
    }
}
