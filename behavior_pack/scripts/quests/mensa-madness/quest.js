import { system, world } from '@minecraft/server'
import { addEcts, getEcts, MAX_ECTS, refreshEctsLabel } from '../../ects.js'
import { questlog } from '../../questlog.js'
import { isSetupCompass } from '../../util/setup-menu.js'
import { afterMapCleanup } from '../../util/storage.js'
import { hasStudentId } from '../../util/student-id.js'
import { createCookingDialog, createMissingStudentIdDialog } from './dialog.js'
import { cookSoup, findCookedSoup, sameLocation, startAttempt, tasteSoup } from './kitchen.js'
import { clearProgress, readIntroduction, readLayout, writeAttempt } from './persist.js'

const COOK_TYPE = 'dhsn:cafeteria_cook'
const QUEST_ECTS = 10

/**
 * @typedef {object} Conversation
 * @property {import('@minecraft/server').Player} player
 * @property {import('@minecraft/server').Entity} cook
 * @property {import('@minecraft/server-ui').CustomForm} [form]
 */
/** @type {Conversation | undefined} */
let activeConversation

/** @type {ReturnType<typeof questlog.createEntry> | undefined} */
let questlogEntry

function updateQuestlog() {
    const { accepted, attempt: { soup } } = readIntroduction()
    if (!accepted || (soup?.tasted && soup.mistakes.length === 0)) {
        if (questlogEntry) questlog.removeEntry(questlogEntry)
        questlogEntry = undefined
        return
    }

    const preparation = 'Suppe nach Rezeptur vorbereiten'
    const lines = [soup ? `§a${preparation}§r` : preparation]
    if (soup) {
        const tasting = 'Suppe abschmecken lassen'
        lines.push(soup.tasted ? `§a${tasting}§r` : tasting)
        if (soup.tasted) lines.push('Neues Rezept bei Mensaköchin holen')
    }

    if (questlogEntry) {
        questlogEntry.lines = lines
    } else {
        questlogEntry = questlog.createEntry({ title: 'Mensa Madness', lines })
    }
}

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
        const recipe = startAttempt(readLayout().stations, previousRecipe)
        updateQuestlog()
        return recipe
    } catch (error) {
        console.error(`[Mensa Madness recipe]: ${String(error)}`)
        conversation.player.sendMessage(
            '§cDie Suppe muss warten. In der Küche ist noch nicht alles bereit.'
        )
    }
}

/** @param {import('@minecraft/server').Player} player */
function awardCompletionReward(player) {
    const { recipe, attempt } = readIntroduction()
    const soup = attempt.soup
    if (!recipe || !soup?.tasted || soup.mistakes.length > 0 || soup.reward?.paid) return false

    const before = getEcts(player)
    const reward = soup.reward ?? { targetEcts: Math.min(before + QUEST_ECTS, MAX_ECTS) }
    // Save the target first so a retry after crediting ECTS cannot award them again.
    if (!soup.reward) writeAttempt(recipe, { ...attempt, soup: { ...soup, reward } })

    const amount = soup.reward ? reward.targetEcts - before : QUEST_ECTS
    if (amount > 0) {
        try {
            addEcts(player, amount)
        } catch (error) {
            console.warn(`[Mensa Madness reward]: ${String(error)}`)
        }
    }
    if (getEcts(player) < reward.targetEcts) {
        throw new Error('Die ECTS konnten nicht verbucht werden.')
    }
    writeAttempt(recipe, { ...attempt, soup: { ...soup, reward: { ...reward, paid: true } } })
    return true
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
    let rewardPaid = false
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
        const soup = introduction.attempt.soup
        const completed = soup?.tasted === true && soup.mistakes.length === 0
        // A successful tasting saved before rewards were added can still be paid out.
        if (completed) rewardPaid = awardCompletionReward(player)
        form = createCookingDialog(player, {
            recipe,
            showInstructions,
            completed,
            canTaste: Boolean(soup && !soup.tasted && findCookedSoup(player, soup.id)),
            onStart: () => assignRecipe(conversation, recipe),
            onTaste: () => {
                if (!soup || !hasStudentId(player)) return
                const mistakes = tasteSoup(player, soup.id)
                if (mistakes) updateQuestlog()
                if (mistakes?.length === 0) rewardPaid = awardCompletionReward(player)
                return mistakes
            },
            canContinue: () => canTalk(conversation),
            onError: (error) => reportDialogueError(conversation, error),
        })
    }
    conversation.form = form
    try {
        await form.show()
    } finally {
        if (player.isValid && form.isShowing()) form.close()
        if (rewardPaid) refreshEctsLabel(player)
    }
}

function cancelConversation() {
    const conversation = activeConversation
    activeConversation = undefined
    if (conversation?.player.isValid && conversation.form?.isShowing()) {
        conversation.form.close()
    }
}

function refreshAfterProgressReset() {
    try {
        cancelConversation()
    } finally {
        updateQuestlog()
    }
}

export function resetMensaMadness() {
    clearProgress()
    refreshAfterProgressReset()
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

world.afterEvents.playerInteractWithBlock.subscribe((event) => {
    const { block, player, isFirstEvent, beforeItemStack } = event
    if (!isFirstEvent || block.typeId !== 'minecraft:barrel' || isSetupCompass(beforeItemStack)) return

    const location = { position: block.location, dimensionId: block.dimension.id }
    const { stations } = readLayout()
    if (
        !sameLocation(location, stations.ingredientBarrel) &&
        !sameLocation(location, stations.fuelBarrel)
    ) return

    const { recipe, attempt } = readIntroduction()
    if (!recipe || attempt.soup || attempt.washedHands || attempt.openedBeforeWashing) return
    if (!hasStudentId(player)) return
    writeAttempt(recipe, { ...attempt, openedBeforeWashing: true })
})

world.afterEvents.buttonPush.subscribe(({ block, source }) => {
    if (source?.typeId !== 'minecraft:player') return
    const location = { position: block.location, dimensionId: block.dimension.id }
    const { stations } = readLayout()
    const washing = sameLocation(location, stations.washButton)
    if (!washing && !sameLocation(location, stations.cookButton)) return

    const player = /** @type {import('@minecraft/server').Player} */ (source)
    const { recipe, attempt } = readIntroduction()
    if (!recipe || !hasStudentId(player)) return
    try {
        if (washing) {
            if (!attempt.soup && !attempt.washedHands) {
                writeAttempt(recipe, { ...attempt, washedHands: true })
                player.sendMessage('§aDu hast dir die Hände gewaschen.')
            }
            return
        }

        if (attempt.soup) {
            const hint = attempt.soup.tasted
                ? 'Die Mensaköchin hat deine Suppe schon probiert.'
                : 'Du hast schon eine Suppe gekocht. Bring sie der Mensaköchin zum Probieren.'
            player.sendMessage(`§e${hint}`)
            return
        }

        const hints = cookSoup(player, stations, recipe, attempt)
        if (hints.length > 0) {
            for (const hint of hints) player.sendMessage(`§e${hint}`)
        } else {
            updateQuestlog()
            player.sendMessage('§aDie Suppe ist fertig! Bring sie der Mensaköchin zum Probieren.')
        }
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

world.afterEvents.worldLoad.subscribe(updateQuestlog)

afterMapCleanup(refreshAfterProgressReset)
