import {
    CustomForm,
    ObservableBoolean,
    ObservableString,
} from '@minecraft/server-ui'
import * as Persist from './persist.js'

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
 * Accepting is saved before closing and is the handoff to the unimplemented phase 2.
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
    const form = new CustomForm(player, 'Prof. Dr. Albert Brenner')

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
        ) return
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
            () => act(() => {
                if (page > 0 && page < 3) {
                    page--
                    updatePage()
                }
            }),
            { disabled: previousDisabled }
        )
        .button(
            'Weiter',
            () => act(() => {
                if (page < 2) {
                    page++
                    updatePage()
                }
            }),
            { visible: nextVisible }
        )
        .button(
            'Ich helfe Ihnen gerne.',
            () => act(() => {
                if (page !== 2) return
                Persist.writeIntroResult({ page, accepted: true })
                result = 'accepted'
                form.close()
            }),
            { visible: choiceVisible }
        )
        .button(
            'Vielleicht später. Im Moment traue ich mir das nicht zu.',
            () => act(() => {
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
