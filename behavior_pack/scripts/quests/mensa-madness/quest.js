import { system, world } from '@minecraft/server'
import { isSetupCompass } from '../../util/setup-menu.js'
import { afterMapCleanup } from '../../util/storage.js'
import { hasStudentId } from '../../util/student-id.js'
import { createCookingDialog, createMissingStudentIdDialog } from './dialog.js'
import { getEmptyInputHints, sameLocation, startAttempt } from './kitchen.js'
import { readIntroduction, readLayout } from './persist.js'

const COOK_TYPE = 'dhsn:cafeteria_cook'

/**
 * @typedef {object} Conversation
 * @property {import('@minecraft/server').Player} player
 * @property {import('@minecraft/server').Entity} cook
 * @property {import('@minecraft/server-ui').CustomForm} [form]
 */
/** @type {Conversation | undefined} */
let activeConversation

/** @param {Conversation} conversation */
function canTalk(conversation) {
    const { player, cook } = conversation
    return (
        activeConversation === conversation &&
        player.isValid &&
        cook.isValid &&
        player.dimension.id === cook.dimension.id
    )
}

/**
 * @param {Conversation} conversation
 * @param {import('./persist.js').Recipe} [previousRecipe]
 */
function assignRecipe(conversation, previousRecipe) {
    if (!canTalk(conversation) || !hasStudentId(conversation.player)) return
    try {
        return startAttempt(readLayout().stations, previousRecipe)
    } catch (error) {
        console.error(`[Mensa Madness recipe]: ${String(error)}`)
        conversation.player.sendMessage(
            '§cDie Suppe muss warten. In der Küche ist noch nicht alles bereit.'
        )
    }
}

/**
 * @param {Conversation} conversation
 * @param {unknown} error
 */
function reportDialogueError(conversation, error) {
    console.error(`[Mensa Madness dialogue]: ${String(error)}`)
    if (activeConversation === conversation && conversation.player.isValid) {
        conversation.player.sendMessage(
            '§cWo waren wir stehen geblieben? Sprich mich bitte noch mal an.'
        )
    }
}

/** @param {Conversation} conversation */
async function talkToCook(conversation) {
    if (!canTalk(conversation)) return
    const { player } = conversation
    let form
    if (!hasStudentId(player)) {
        form = createMissingStudentIdDialog(player)
    } else {
        const introduction = readIntroduction()
        let recipe = introduction.recipe
        let showInstructions = false
        if (introduction.accepted && !recipe) {
            recipe = assignRecipe(conversation)
            if (!recipe) return
            showInstructions = true
        }
        form = createCookingDialog(player, {
            recipe,
            showInstructions,
            onStart: () => assignRecipe(conversation, recipe),
            canContinue: () => canTalk(conversation),
            onError: (error) => reportDialogueError(conversation, error),
        })
    }
    conversation.form = form
    try {
        await form.show()
    } finally {
        if (player.isValid && form.isShowing()) form.close()
    }
}

function cancelConversation() {
    const conversation = activeConversation
    activeConversation = undefined
    if (conversation?.player.isValid && conversation.form?.isShowing()) {
        conversation.form.close()
    }
}

world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (
        event.cancel ||
        event.target.typeId !== COOK_TYPE ||
        isSetupCompass(event.itemStack)
    ) return

    event.cancel = true
    if (activeConversation) return
    const conversation = { player: event.player, cook: event.target }
    activeConversation = conversation
    system.run(() => {
        void talkToCook(conversation)
            .catch((error) => reportDialogueError(conversation, error))
            .finally(() => {
                if (activeConversation === conversation) activeConversation = undefined
            })
    })
})

world.afterEvents.buttonPush.subscribe(({ block, source }) => {
    if (source?.typeId !== 'minecraft:player') return
    const location = { position: block.location, dimensionId: block.dimension.id }
    const { stations } = readLayout()
    if (!sameLocation(location, stations.cookButton)) return

    const player = /** @type {import('@minecraft/server').Player} */ (source)
    if (!readIntroduction().recipe || !hasStudentId(player)) return
    try {
        const hints = getEmptyInputHints(stations)
        for (const hint of hints) player.sendMessage(`§e${hint}`)
    } catch (error) {
        console.warn(`[Mensa Madness kitchen]: ${String(error)}`)
        if (player.isValid) {
            player.sendMessage('§cIn der Küche stimmt etwas nicht. So können wir die Suppe gerade nicht kochen.')
        }
    }
})

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    if (activeConversation?.player.id === playerId) cancelConversation()
})

afterMapCleanup(cancelConversation)
