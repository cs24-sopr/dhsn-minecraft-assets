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
 * Creates one form that updates in place after accepting or restarting the quest.
 * @param {import('@minecraft/server').Player} player
 * @param {object} options
 * @param {import('./persist.js').Recipe} [options.recipe] Previously accepted recipe.
 * @param {boolean} options.showInstructions Shows a newly assigned recipe immediately.
 * @param {() => import('./persist.js').Recipe | undefined} options.onStart
 * @param {() => boolean} options.canContinue
 * @param {(error: unknown) => void} options.onError
 */
export function createCookingDialog(
    player,
    { recipe, showInstructions, onStart, canContinue, onError }
) {
    let pages = recipe && showInstructions ? cookingPages(recipe) : undefined
    let pageIndex = 0
    const title = new ObservableString(COOK_NAME)
    const text = new ObservableUIRawMessage({
        text: recipe ? RESTART_OFFER : HELP_OFFER,
    })
    const nextLabel = new ObservableString(
        recipe ? 'Neuen Versuch starten' : 'Klar, ich helfe dir!'
    )
    const backVisible = new ObservableBoolean(false)
    const declineVisible = new ObservableBoolean(!pages)
    const form = new CustomForm(player, title)

    function updatePage() {
        if (!pages) return
        title.setData(`${COOK_NAME} [${pageIndex + 1} von ${pages.length}]`)
        text.setData(pages[pageIndex])
        nextLabel.setData(pageIndex === pages.length - 1 ? 'Fertig' : 'Weiter')
        backVisible.setData(pageIndex > 0)
        declineVisible.setData(false)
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
