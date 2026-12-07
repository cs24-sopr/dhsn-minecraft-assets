import { system, world } from "@minecraft/server";
import { ActionFormData, FormCancelationReason, ModalFormData } from "@minecraft/server-ui";
import { questlog } from "../questlog.js";
import { keepOnCleanup } from "./storage.js";

// The "Delivery-Modus" protects the map we build on: steps that change the world for good (the final quest moves all
// NPCs out of the building, spawns Nimbus, sets the night; the test setup of the final quest overwrites blocks) only
// run in a world where the mode is on. It is off in every world until it is switched on with
//   /scriptevent dhsn:delivery_mode        shows a warning; the builder has to type CONFIRM_TEXT to switch it on
//   /scriptevent dhsn:delivery_mode off    switches it off again (no confirmation needed)
// Only two reasons to switch it on, both NEVER in the main world:
// 1. testing the final quest, in a backup copy of the world;
// 2. making the delivery version of the world, in a copy, so the original stays as it is.
// The mode is saved in the world and survives /scriptevent dhsn:map_cleanup, so the delivered copy keeps it.
// While it is off, the questlog shows a red line "Delivery-Modus aus" at the top.
// Documentation: docs/delivery-mode.md

const PROPERTY = "dhsn:delivery_mode";
const COMMAND = "dhsn:delivery_mode";
export const DELIVERY_MODE_COMMAND = `/scriptevent ${COMMAND}`;
export const CONFIRM_TEXT = "I understand the consequences of this action";

keepOnCleanup(PROPERTY);

const TEXTS = {
    overlay: "§cDelivery-Modus aus§r",
    title: "Delivery-Modus aktivieren",
    warning:
        "§c§lAchtung: unumkehrbare Änderungen!§r\n\n"
        + "Im Delivery-Modus darf die Quest „Das große Finale“ die Welt dauerhaft verändern: Alle NPCs werden aus dem Hochschulgebäude "
        + "vor das Gebäude versetzt, Lucas wird verschoben, der Ghast Nimbus erscheint und es wird Nacht. Der Testaufbau der Quest überschreibt "
        + "außerdem Blöcke. Nichts davon lässt sich rückgängig machen.\n\n"
        + "§cNiemals in der Hauptwelt aktivieren, nur in Sicherungen oder Kopien!§r\n\n"
        + "Nur in diesen zwei Fällen einschalten:\n"
        + "1. Um die Finale-Quest zu testen, §lunbedingt in einer Sicherungskopie§r der Welt.\n"
        + "2. Um die finale Auslieferungsversion der Welt zu erstellen, §lunbedingt in einer Kopie§r, damit die Originalwelt unverändert bleibt.\n\n"
        + `Ausschalten: ${DELIVERY_MODE_COMMAND} off`,
    fieldLabel: `Zum Bestätigen genau diesen Satz eintippen:\n§e${CONFIRM_TEXT}§r`,
    submit: "Aktivieren",
    enabled: "Delivery-Modus AN. Die Finale-Quest darf diese Welt jetzt dauerhaft verändern.",
    mismatch: `Der Satz stimmt nicht genau. Der Delivery-Modus bleibt aus. Erneut: ${DELIVERY_MODE_COMMAND}`,
    canceled: "Abgebrochen. Der Delivery-Modus bleibt aus.",
    already: `Der Delivery-Modus ist schon an. Ausschalten: ${DELIVERY_MODE_COMMAND} off`,
    disabled: "Delivery-Modus aus.",
    requiredTitle: "Delivery-Modus nötig",
    close: "Verstanden",
};

/** True if the world may be changed for good (see above). */
export function isDeliveryMode() {
    return world.getDynamicProperty(PROPERTY) === true;
}

function chat(player, text) {
    try {
        player.sendMessage(`§e${text}`);
    } catch {
        // The player left in the meantime.
    }
}

/** Shows a form, retrying while the chat (from typing the command) is still open. */
async function showForm(player, form) {
    for (let attempt = 0; attempt < 40; attempt++) {
        let response;
        try {
            response = await form.show(player);
        } catch {
            return undefined;
        }
        if (response.canceled && response.cancelationReason === FormCancelationReason.UserBusy) {
            await system.waitTicks(10);
            continue;
        }
        return response.canceled ? undefined : response;
    }
    return undefined;
}

/**
 * The warning with the confirmation field. Switches the mode on only if CONFIRM_TEXT was typed exactly.
 * @returns {Promise<boolean>} True if the mode is on afterwards.
 */
export async function promptDeliveryMode(player) {
    if (isDeliveryMode()) {
        chat(player, TEXTS.already);
        return true;
    }
    const form = new ModalFormData().title(TEXTS.title).label(TEXTS.warning).textField(TEXTS.fieldLabel, CONFIRM_TEXT).submitButton(TEXTS.submit);
    const response = await showForm(player, form);
    if (!response) {
        chat(player, TEXTS.canceled);
        return false;
    }
    const typed = String(response.formValues?.find((value) => typeof value === "string") ?? "").trim();
    if (typed !== CONFIRM_TEXT) {
        chat(player, TEXTS.mismatch);
        return false;
    }
    world.setDynamicProperty(PROPERTY, true);
    updateOverlay();
    chat(player, TEXTS.enabled);
    return true;
}

/**
 * Tells the player that a step needs the Delivery-Modus, with the command that opens the warning.
 * @param {string} what What would happen now, e.g. "Jetzt würde die letzte Phase der Quest beginnen …".
 */
export async function showDeliveryModeRequired(player, what) {
    const body = `${what}\n\nDafür muss in dieser Welt der Delivery-Modus an sein. Einschalten (nur in einer Sicherung oder Kopie der Welt!):\n§e${DELIVERY_MODE_COMMAND}§r`;
    await showForm(player, new ActionFormData().title(TEXTS.requiredTitle).body(body).button(TEXTS.close));
}

// --------------------------------------------------
// OVERLAY: a red line at the top of the questlog while the mode is off
// --------------------------------------------------

/** @type {any} */
let overlayEntry;

function updateOverlay() {
    if (isDeliveryMode()) {
        if (overlayEntry) questlog.removeEntry(overlayEntry);
        overlayEntry = undefined;
    } else if (!overlayEntry) {
        overlayEntry = questlog.createEntry({ title: TEXTS.overlay, lines: [], order: -1000 });
    }
}

world.afterEvents.worldLoad.subscribe(() => updateOverlay());
// The property can also change from outside (e.g. /scriptevent dhsn:map_cleanup does not, but a world edit could).
system.runInterval(updateOverlay, 100);

system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity }) => {
    if (id !== COMMAND || sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    if (message.trim() === "off") {
        world.setDynamicProperty(PROPERTY, undefined);
        updateOverlay();
        chat(player, TEXTS.disabled);
        return;
    }
    promptDeliveryMode(player);
});
