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
    'He, du da! Gleich ist Mittagspause, und die Meute hat Hunger. Mir fehlen hier ein paar helfende Hände. Hilfst du mir, die Suppe fürs Mittagessen zu kochen?'
const RESTART_OFFER =
    'Brauchst du einen neuen Versuch? Dann gebe ich dir ein neues Rezept für die Suppe.'

/** @param {import('@minecraft/server').Player} player */
export function createMissingStudentIdDialog(player) {
    const course = readPlayerCourse()
    const directions = course
        ? `Hol ihn bei der Studienorganisation in §6Raum ${getMrsHumboldtRoom(course)}§r und komm dann wieder.`
        : 'Der Ersti-Coach Lucas zeigt dir den Weg zur Studienorganisation.'
    const form = new CustomForm(player, COOK_NAME)
    return form
        .divider()
        .label(
            `Halt, halt! Dafür brauchst du erst deinen Studierendenausweis. ${directions}`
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
            text: 'Drück zuerst den Knopf am Waschbecken und §6wasch dir die Hände§r.',
        },
        {
            rawtext: [
                {
                    text: 'Hol diese Zutaten aus dem Zutatenfass und wirf sie in den Kessel.\n',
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
                { text: 'Hol §61× ' },
                itemName(recipe.fuel),
                {
                    text: '§r aus dem Brennstofffass und leg es in den Brennstoffschlitz des Ofens. Drück danach den Knopf zum Suppenkochen.',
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
            () => act(() => {
                if (pageIndex === 0) return
                pageIndex--
                updatePage()
            }),
            { visible: backVisible }
        )
        .button(nextLabel, () => act(advance))
        .button(
            recipe ? 'Schließen' : 'Vielleicht später.',
            () => act(() => {
                if (!pages) form.close()
            }),
            { visible: declineVisible }
        )
}
