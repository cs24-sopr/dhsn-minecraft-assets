import { ItemTypes } from '@minecraft/server'
import {
    CustomForm,
    ObservableBoolean,
    ObservableString,
    ObservableUIRawMessage,
} from '@minecraft/server-ui'
import { readPlayerCourse } from '../operation-freshman/persist.js'
import { getMrsHumboldtRoom } from '../operation-freshman/utils.js'

const COOK_NAME = 'Mensaköchin'
const HELP_OFFER =
    'Na, du kommst gerade recht! Gleich ist Mittagspause, und ich bin mit der Suppe noch nicht so weit. Kannst du mir in der Küche zur Hand gehen?'
const RESTART_OFFER =
    'Wollen wir noch mal von vorn anfangen? Ich räum den Suppentopf und den Ofen aus und sag dir, was diesmal in die Suppe kommt.'
const TASTE_OFFER = 'Du hast die Suppe dabei! Soll ich mal probieren?'
const TASTE_SUCCESS =
    'Mmmh, die Suppe schmeckt köstlich! Das hast du richtig gut gemacht. Vielen Dank für deine Hilfe!'
const COMPLETED_GREETING = 'Schön, dass du noch mal vorbeischaust! Danke für die leckere Suppe.'

/** @type {Record<import('./persist.js').CookingMistake, string>} */
const MISTAKE_FEEDBACK = {
    hands: 'Du hast dir vor dem Kochen die Hände nicht gewaschen.',
    lateWashing: 'Du warst schon an den Vorräten, bevor du dir die Hände gewaschen hast.',
    ingredients: 'Im Suppentopf waren nicht die drei Zutaten, die ich dir genannt habe.',
    ingredientAmount: 'Bei den Zutaten hat die Menge nicht gestimmt. Von jeder Sorte kommt genau ein Stück in die Suppe.',
    fuel: 'Du hast einen anderen Brennstoff genommen als den, den ich dir genannt habe.',
    fuelAmount: 'Von dem Brennstoff hätte ein Stück gereicht.',
    oven: 'Oben im Ofen gehört nichts hinein. Wir brauchen ihn hier nur für den Brennstoff.',
}

/** @param {import('@minecraft/server').Player} player */
export function createMissingStudentIdDialog(player) {
    const course = readPlayerCourse()
    const directions = course
        ? `Den bekommst du bei der Studienorganisation in §6Raum ${getMrsHumboldtRoom(course)}§r. Komm danach wieder, ja?`
        : 'Frag am besten Lucas. Er zeigt dir, wo du deinen Ausweis bekommst.'
    const form = new CustomForm(player, COOK_NAME)
    return form
        .divider()
        .label(
            `Moment mal! Bevor du hier mit anpackst, brauchst du deinen Studierendenausweis. ${directions}`
        )
        .divider()
        .button('Schließen', () => form.close())
}

function itemName(typeId) {
    const key = ItemTypes.get(typeId)?.localizationKey
    return key ? { translate: key } : { text: typeId }
}

/** @param {import('./persist.js').Recipe} recipe */
function cookingPages(recipe) {
    return [
        {
            text: 'Bevor du die Zutaten für die Suppe oder den Brennstoff anfässt musst du dir §6die Hände waschen§r.',
        },
        {
            rawtext: [
                {
                    text: 'Schaue in das §6Zutatenlager§r. Von diesen drei Zutaten kommt je ein Stück in den Suppentopf.\n',
                },
                ...recipe.ingredients.flatMap((typeId) => [
                    { text: '\n§61× ' },
                    itemName(typeId),
                    { text: '§r' },
                ]),
            ],
        },
        {
            rawtext: [
                { text: 'Jetzt ist der Ofen dran. Hol §61× ' },
                itemName(recipe.fuel),
                {
                    text: '§r aus dem Brennstofflager und leg es unten in den Ofen. Oben bleibt frei. Wenn alles bereit ist kannst du die Suppe kochen.',
                },
            ],
        },
    ]
}

/**
 * Creates one form for the recipe instructions and the cook's tasting feedback.
 * @param {import('@minecraft/server').Player} player
 * @param {object} options
 * @param {import('./persist.js').Recipe} [options.recipe] Previously accepted recipe.
 * @param {boolean} options.showInstructions Shows a newly assigned recipe immediately.
 * @param {boolean} options.completed
 * @param {boolean} options.canTaste
 * @param {() => import('./persist.js').Recipe | undefined} options.onStart
 * @param {() => import('./persist.js').CookingMistake[] | undefined} options.onTaste
 * @param {() => boolean} options.canContinue
 * @param {(error: unknown) => void} options.onError
 */
export function createCookingDialog(
    player,
    { recipe, showInstructions, completed, canTaste, onStart, onTaste, canContinue, onError }
) {
    let pages = recipe && showInstructions ? cookingPages(recipe) : undefined
    let pageIndex = 0
    let finished = completed
    const title = new ObservableString(COOK_NAME)
    let greeting = recipe ? RESTART_OFFER : HELP_OFFER
    let actionLabel = recipe ? 'Neuen Versuch starten' : 'Klar, ich helfe dir!'
    if (canTaste) greeting = TASTE_OFFER
    if (completed) {
        greeting = COMPLETED_GREETING
        actionLabel = 'Schließen'
    }
    const text = new ObservableUIRawMessage({ text: greeting })
    const nextLabel = new ObservableString(actionLabel)
    const backVisible = new ObservableBoolean(false)
    const declineVisible = new ObservableBoolean(!pages && !finished)
    const tasteVisible = new ObservableBoolean(!pages && !finished && canTaste)
    const form = new CustomForm(player, title)

    function updatePage() {
        if (!pages) return
        title.setData(`${COOK_NAME} [${pageIndex + 1} von ${pages.length}]`)
        text.setData(pages[pageIndex])
        nextLabel.setData(pageIndex === pages.length - 1 ? 'Fertig' : 'Weiter')
        backVisible.setData(pageIndex > 0)
        declineVisible.setData(false)
        tasteVisible.setData(false)
    }

    /** @param {() => void} action */
    function act(action) {
        if (!canContinue() || !form.isShowing()) return
        try {
            action()
        } catch (error) {
            if (form.isShowing()) form.close()
            onError(error)
        }
    }

    function advance() {
        if (finished) {
            form.close()
            return
        }
        if (!pages) {
            const acceptedRecipe = onStart()
            if (!acceptedRecipe) {
                form.close()
                return
            }
            pages = cookingPages(acceptedRecipe)
        } else if (pageIndex === pages.length - 1) {
            form.close()
            return
        } else {
            pageIndex++
        }
        updatePage()
    }

    function showTasting() {
        if (!tasteVisible.getData()) return
        const mistakes = onTaste()
        tasteVisible.setData(false)
        if (!mistakes) {
            text.setData({ text: 'Bring mir die Suppe, dann kann ich sie probieren.' })
            return
        }
        if (mistakes.length > 0) {
            const feedback = mistakes.map((mistake) => MISTAKE_FEEDBACK[mistake]).join('\n\n')
            text.setData({ text: `Schauen wir mal, was schiefgelaufen ist.\n\n${feedback}` })
            return
        }
        finished = true
        text.setData({ text: TASTE_SUCCESS })
        nextLabel.setData('Schließen')
        declineVisible.setData(false)
    }

    updatePage()
    return form
        .divider()
        .label(text)
        .divider()
        .button(
            'Zurück',
            () =>
                act(() => {
                    if (pageIndex === 0) return
                    pageIndex--
                    updatePage()
                }),
            { visible: backVisible }
        )
        .button('Gekochte Suppe kosten', () => act(showTasting), { visible: tasteVisible })
        .button(nextLabel, () => act(advance))
        .button(
            recipe ? 'Schließen' : 'Vielleicht später.',
            () =>
                act(() => {
                    if (!pages) form.close()
                }),
            { visible: declineVisible }
        )
}
