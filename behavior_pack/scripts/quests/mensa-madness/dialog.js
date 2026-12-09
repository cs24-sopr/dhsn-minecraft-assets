import { ActionFormData } from '@minecraft/server-ui'
import { showForm } from '../../util/setup-menu.js'
import { readPlayerCourse } from '../operation-freshman/persist.js'
import { getMrsHumboldtRoom } from '../operation-freshman/utils.js'

const COOK_NAME = 'Mensaköchin'

/**
 * @param {import('@minecraft/server').Player} player
 * @param {string} text
 */
function showCookMessage(player, text) {
    const form = new ActionFormData()
        .title(COOK_NAME)
        .body(text)
        .button('Schließen')
    return showForm(player, form)
}

/** @param {import('@minecraft/server').Player} player */
export function showMissingStudentIdDialog(player) {
    const course = readPlayerCourse()
    const directions = course
        ? `Hol ihn bei der Studienorganisation in §6Raum ${getMrsHumboldtRoom(course)}§r und komm dann wieder.`
        : 'Der Ersti-Coach Lucas zeigt dir den Weg zur Studienorganisation.'
    return showCookMessage(
        player,
        `Halt, halt! Dafür brauchst du erst deinen Studierendenausweis. ${directions}`
    )
}

/** @param {import('@minecraft/server').Player} player */
export async function offerHelpWithLunch(player) {
    const form = new ActionFormData()
        .title(COOK_NAME)
        .body(
            'He, du da! Gleich ist Mittagspause, und die Meute hat Hunger. Mir fehlen hier ein paar helfende Hände. Hilfst du mir, die Suppe fürs Mittagessen zu kochen?'
        )
        .button('Klar, ich helfe dir!')
        .button('Vielleicht später.')

    const response = await showForm(player, form)
    return response?.selection === 0
}

/** @param {import('@minecraft/server').Player} player */
export function showLunchReminder(player) {
    return showCookMessage(
        player,
        'Danke, dass du mir hilfst! Ich brauche die Suppe fürs Mittagessen.'
    )
}
