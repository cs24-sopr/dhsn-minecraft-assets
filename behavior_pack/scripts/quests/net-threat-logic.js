// The puzzles of the quest "Gefahr aus dem Netz" (quests/net-threat-quest.js) as plain functions, without
// @minecraft/server, so they can be tested without the game. Texts of the answers are the ones of the quest
// description (story team); the dialogs around them are in the quest file.

// The six tasks, in this order. The keys are used for mistakes, hints and the ECTS.
export const TASKS = ["phishing", "oldPassword", "newPassword", "caesar", "server", "firewall"];

// --------------------------------------------------
// TASK 1: PHISHING MAIL
// --------------------------------------------------

// The features the player can tick, in this order. Right: 1, 3, 5, 6.
export const PHISHING_OPTIONS = [
    "Die Absenderadresse gehört nicht zur offiziellen Hochschuladresse.",
    "Der Absender verwendet eine allgemeine Grußformel.",
    "Der Link führt auf eine unbekannte bzw. nicht offizielle Internetseite.",
    "Die E-Mail enthält mehrere Rechtschreibfehler.",
    "Der Mitarbeitende soll die Zugangsdaten über einen Link eingeben.",
    "Die Nachricht setzt unter Zeitdruck und droht mit einer Kontosperrung.",
    "Die Nachricht informiert über eine technische Überprüfung des Benutzerkontos.",
];
const PHISHING_RIGHT = [0, 2, 4, 5];

/**
 * @param {boolean[]} ticked One value per entry of PHISHING_OPTIONS.
 * @returns {{ right: boolean, found: number }} right: exactly the right features; found: how many of the right
 *     features are ticked (0–4). Wrongly ticked features are not counted and not named, so the number does not
 *     give the solution away.
 */
export function checkPhishing(ticked) {
    const isTicked = (index) => ticked?.[index] === true;
    const found = PHISHING_RIGHT.filter(isTicked).length;
    const wrong = PHISHING_OPTIONS.some((_, index) => isTicked(index) && !PHISHING_RIGHT.includes(index));
    return { right: found === PHISHING_RIGHT.length && !wrong, found };
}

// --------------------------------------------------
// TASK 2: OLD PASSWORD
// --------------------------------------------------

// "Portal + Raum + !": Campus Dual (also "Campus" or "CD", as the hint says) + room 108 + "!".
// Upper and lower case count, like in a real password (decision of the user, 30.11.2026).
export const OLD_PASSWORDS = ["Campus108!", "CampusDual108!", "CD108!"];
// Typing this cancels the input, so the player can look around again.
export const CANCEL_INPUT = "1";

/**
 * @param {string | undefined} text The input. Spaces before and after are ignored.
 * @returns {"right" | "wrong" | "cancel"}
 */
export function checkOldPassword(text) {
    const value = String(text ?? "").trim();
    if (value === CANCEL_INPUT) return "cancel";
    return OLD_PASSWORDS.includes(value) ? "right" : "wrong";
}

// --------------------------------------------------
// TASK 3: NEW PASSWORD
// --------------------------------------------------

// The five suggestions in this order; the fourth is the safe one.
export const NEW_PASSWORDS = ["Mia7!", "CampusDual2026!", "S0mmEr2026!", "Nebel-Kr@nich-7!Mos@ik", "S@ch5enDHSN#"];
export const NEW_PASSWORD_RIGHT = 3;

// --------------------------------------------------
// TASK 4: CAESAR
// --------------------------------------------------

export const CAESAR_SHIFT = 3;
export const CAESAR_SOLUTION = "PHANTOM";

/**
 * Shifts every letter A–Z by `shift` places in the alphabet (negative: back); other characters stay.
 * @param {string} text
 * @param {number} shift
 */
export function caesar(text, shift) {
    return String(text).toUpperCase().replace(/[A-Z]/g, (letter) => String.fromCharCode(((letter.charCodeAt(0) - 65 + shift + 26 * 10) % 26) + 65));
}

// The encrypted message the player sees: SKDQWRP.
export const CAESAR_MESSAGE = caesar(CAESAR_SOLUTION, CAESAR_SHIFT);

/**
 * Upper and lower case and spaces do not matter ("Phantom", " phantom ").
 * @param {string | undefined} text
 */
export function checkCaesar(text) {
    return String(text ?? "").replace(/\s+/g, "").toUpperCase() === CAESAR_SOLUTION;
}

// --------------------------------------------------
// TASK 5: SERVERS
// --------------------------------------------------

export const SERVERS = ["A", "B", "C", "D"];
// The unknown external connection that has to be switched off.
export const WRONG_SERVER = "B";

// --------------------------------------------------
// ECTS
// --------------------------------------------------

// Story team (dhsn-minecraft-assets#193, docs/Ects.md): 10 to 30. BASE_ECTS for finishing (the firewall has no
// deduction), plus per task its maximum minus 1 per wrong answer (at most mistakeCap) and minus hintCost if Lucas' hint
// was used. Only the Caesar hint costs something; the other hints are free.
export const BASE_ECTS = 10;

/** @type {Record<string, { max: number, mistakeCap: number, hintCost: number }>} */
export const TASK_ECTS = {
    phishing: { max: 5, mistakeCap: 5, hintCost: 0 },
    oldPassword: { max: 3, mistakeCap: 3, hintCost: 0 },
    newPassword: { max: 4, mistakeCap: 4, hintCost: 0 },
    caesar: { max: 5, mistakeCap: 3, hintCost: 2 },
    server: { max: 3, mistakeCap: 3, hintCost: 0 },
    firewall: { max: 0, mistakeCap: 0, hintCost: 0 },
};

/**
 * @typedef {{ mistakes?: Record<string, number>, hints?: Record<string, boolean>, retaken?: Record<string, boolean> }} Progress
 *     retaken: tasks whose retake ("Nachprüfung") after the quest was passed; they count in full.
 */

/**
 * The ECTS of one task (without BASE_ECTS).
 * @param {Progress} progress
 * @param {string} task
 */
export function taskEcts(progress, task) {
    const rule = TASK_ECTS[task];
    if (!rule) return 0;
    if (progress.retaken?.[task] === true) return rule.max;
    const mistakes = Math.min(progress.mistakes?.[task] ?? 0, rule.mistakeCap);
    const hint = progress.hints?.[task] === true ? rule.hintCost : 0;
    return Math.max(0, rule.max - mistakes - hint);
}

/** @param {string} task @returns {number} The most ECTS the task can give. */
export function taskMaxEcts(task) {
    return TASK_ECTS[task]?.max ?? 0;
}

/**
 * @param {Progress} progress
 * @returns {number}
 */
export function gradeEcts(progress) {
    return TASKS.reduce((total, task) => total + taskEcts(progress, task), BASE_ECTS);
}

export const MAX_QUEST_ECTS = TASKS.reduce((total, task) => total + taskMaxEcts(task), BASE_ECTS);

// --------------------------------------------------
// RETAKE ("NACHPRÜFUNG") AFTER THE QUEST
// --------------------------------------------------

// Tasks that can be retaken at the lecturer after the quest, as one question each. The firewall task cannot lose ECTS
// (no mistakes, no hint), so it has no retake.
export const RETAKE_TASKS = ["phishing", "oldPassword", "newPassword", "caesar", "server"];

/**
 * The tasks that gave less than the full ECTS and can still be retaken, in the order of the quest.
 * @param {Progress} progress
 * @returns {string[]}
 */
export function retakeTasks(progress) {
    return RETAKE_TASKS.filter((task) => taskEcts(progress, task) < taskMaxEcts(task));
}
