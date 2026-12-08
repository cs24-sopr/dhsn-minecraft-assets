import { system, world } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { addEcts, getEcts, getTitle, MAX_ECTS, refreshEctsLabel } from "../ects.js";
import { onBlockInteract, onEnterTerritory } from "../events/index.js";
import { createArea, isInArea } from "../events/area.js";
import { questlog } from "../questlog.js";
import { isSetupCompass, showForm } from "../util/setup-menu.js";
import { parseJson } from "../util/storage.js";
import { checkStudentRequirement } from "../util/student-id.js";
import {
    CAESAR_MESSAGE,
    checkCaesar,
    checkOldPassword,
    checkPhishing,
    gradeEcts,
    NEW_PASSWORD_RIGHT,
    NEW_PASSWORDS,
    PHISHING_OPTIONS,
    retakeTasks,
    SERVERS,
    TASKS,
    taskEcts,
    taskMaxEcts,
    WRONG_SERVER,
} from "./net-threat-logic.js";

// Quest "Gefahr aus dem Netz" (dhsn-minecraft-assets#142), study program Informatik:
// 1. Room 103: the lecturer Prof. Dr. Ada Lovelace speaks to the player as soon as they come near her. A hacker got
//    into the university portal Campus Dual. Accept or decline (declining: she asks again next time).
// 2. Accepted: she sends the player to room 108 (the desk of the staff member who fell for the phishing mail) and
//    meets them there: the screen turns black and she stands in 108. The Ersti-Coach Lucas appears and follows the
//    player; right-clicking him gives a hint (only the Caesar hint costs ECTS).
// 3. In 108 the player finds the printed mail and the note with the password hint and answers four questions at
//    Lovelace: phishing features, old password, new password, Caesar cipher.
// 4. Then she goes ahead to the server room 110 (screen black again). There the player reads the network overview
//    on the monitor, switches off server B (the wrong servers stay on) and finds the hidden firewall lever.
// 5. Lovelace thanks the player, 10 to 30 ECTS (by mistakes and the Caesar hint, net-threat-logic.js), she goes back
//    to 103 and Lucas leaves.
// 6. Afterwards, in room 103, Lovelace offers a retake ("Nachprüfung") of every task that gave less than the full ECTS
//    (a mistake or the Caesar hint): one question each; passed, the missing ECTS of that task are given.
// The game is single player: the progress is stored once per world. The player may walk away at any time and go on
// later; nothing is lost. Puzzles: quests/net-threat-logic.js. Places: setup menu (quests/net-threat-setup.js).
// Documentation: docs/quests/net-threat-quest.md

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

/**
 * @typedef {import("@minecraft/server").Vector3} Vector3
 * @typedef {{ location: Vector3, facing?: Vector3 }} Place A position and the point to look at.
 */

/**
 * Everything the quest needs to know about the map, built from the setup menu values (see mapLayout).
 * @typedef {object} NetThreatLayout
 * @property {string} dimension
 * @property {{ home: Place, office: Place, serverRoom: Place }} lecturerPlaces Lovelace in room 103, 108 and 110.
 * @property {Vector3} mail The block that is the printed mail (room 108).
 * @property {Vector3} note The note with the password hint (room 108).
 * @property {{ from: Vector3, to: Vector3 }} serverRoom Room 110; entering it the first time in task 5 makes Lovelace speak.
 * @property {Vector3} monitor The monitor with the network overview.
 * @property {Record<string, Vector3>} servers Server A–D (one of their two blocks).
 * @property {Vector3} lever The hidden firewall lever.
 */

// The lecturer: the NPC with this tag (the asset is dhsn:ada_lovelace). The setup menu sets the tag.
export const LECTURER_TAG = "dhsn:net_threat_lecturer";
export const LECTURER_ENTITY = "dhsn:ada_lovelace";
const LECTURER_NAME = "Prof. Dr. Ada Lovelace";

// Lucas, the Ersti-Coach, who comes along and gives hints. Spawned by the quest with this tag, removed at the end.
// He follows players with FOLLOW_TAG (the follow_mob filter in ersti_coach.behavior.json, as in Operation Erstsemester).
const LUCAS_ENTITY = "dhsn:ersti_coach";
const LUCAS_TAG = "dhsn:net_threat_lucas";
// His name above the head and the title of his dialogs, as in Operation Erstsemester. An NPC entity sets its default name
// "NPC" shortly after spawning, so the reconcile sets the name again whenever it differs (like Lovelace's).
const LUCAS_NAME = "Lucas (mit c)";
const FOLLOW_TAG = "dhsn:lucas_follow_target";
// Marks players this quest gave FOLLOW_TAG, so only those lose it again (Operation Erstsemester uses the same tag).
const OWN_FOLLOW_TAG = "dhsn:net_threat_follow";
// Lucas is put next to the player when he is farther away than this (stuck at a door, stairs, ...).
const LUCAS_MAX_DISTANCE = 20;

// Lovelace starts the quest when the player comes this close to her place in room 103 (blocks, sideways); not the
// whole room, because room 103 is also the lamp room of the quest "Schaltalgebra".
const GREETING_RADIUS = 4;
// Ticks between coming near and Lovelace speaking.
const GREETING_DELAY = 10;
// Ticks between the reconcile runs (Lovelace's place, Lucas, pending ECTS).
const RECONCILE_INTERVAL = 20;
// The end on the screen (see celebrate): the ECTS label above the XP bar is updated by a hidden 1-tick title (ects.js);
// our big title comes this many ticks later, so the HUD sees the label first.
const REWARD_TITLE_DELAY = 40;
// How long a big title stays: fade in 10 + stay 60 + fade out 20 ticks. Afterwards the ECTS label is sent again.
const BIG_TITLE_TICKS = 90;
// How long "Gefahr aus dem Netz abgeschlossen" stays in the questlog (ticks).
const COMPLETED_SHOWN = 200;

// Server blocks by letter (assets#135; switched by server.js outside the quest).
export const SERVER_BLOCKS = { A: "dhsn:server_a", B: "dhsn:server_b", C: "dhsn:server_c", D: "dhsn:server_d" };

// Hook for what follows the quest. Called once when the quest is finished.
function onQuestFinished(player) {}

// Dialog texts from the quest description of the story team (notizen, "Quest_beschreibung_gefahr_aus_netz.md"),
// adapted to the rooms 103 → 108 → 110 and to the decisions in the plan: the person who fell for the mail is
// "der Mitarbeitende", lecturers say "Sie", Lucas says "du". Texts that are not in the description are marked.
// All chat output is yellow (see chat()), so chat texts contain no color codes.
const HINT = (text) => `\n\n§7${text}§r`;
const MAIL =
    "Betreff: Dringende Kontobestätigung\n"
    + "Absender: it-support@campus-dual-sicherheit.com\n\n"
    + "Sehr geehrter Mitarbeitender,\n"
    + "aufgrund eines technischen Problems muss Ihr Zugang zum Hochschulportal Campus Dual überprüft werden.\n"
    + "Bitte bestätigen Sie Ihre Zugangsdaten innerhalb der nächsten 24 Stunden über den folgenden Link:\n"
    + "www.campus-dual-login-sicherheit.com\n"
    + "Andernfalls wird Ihr Benutzerkonto vorübergehend gesperrt.\n"
    + "Vielen Dank!\nIhr IT-Support";
export const TEXTS = {
    questTitle: "Gefahr aus dem Netz",
    objective: "Unterstütze Frau Prof. Dr. Ada Lovelace bei der Untersuchung des Sicherheitsvorfalls und hilf dabei, das Hochschulportal Campus Dual wieder abzusichern.",
    goals: {
        phishing: "Untersuche die verdächtige E-Mail und nenne die Merkmale einer Phishing-Mail.",
        oldPassword: "Finde anhand der Hinweise das alte Passwort heraus.",
        newPassword: "Wähle ein sicheres neues Passwort aus.",
        caesar: "Entschlüssele die hinterlassene Nachricht.",
        server: "Identifiziere und unterbreche die unbekannte Netzwerkverbindung.",
        firewall: "Finde den Firewall-Schalter und aktiviere die Firewall.",
    },
    // Not in the description: where to go, as a short questlog line.
    whereOffice: "Frau Lovelace wartet in Raum 108.",
    whereServerRoom: "Frau Lovelace wartet im Serverraum 110.",
    lecturerName: LECTURER_NAME,
    lucasName: LUCAS_NAME,
    next: "Weiter",
    close: "Schließen",
    // Phase 1.
    offer: [
        "Guten Tag! Schön, dass Sie vorbeischauen. Mein Name ist Frau Prof. Dr. Ada Lovelace und ich bin eine von vielen Informatikdozenten an der Hochschule.\n"
            + "Ich bin gerade mit einem interessanten Fall der IT-Sicherheit beschäftigt: Das Hochschulportal Campus Dual wurde Ziel eines unbefugten Zugriffs.",
        "Ein Mitarbeitender ist vor Kurzem auf eine gefälschte E-Mail hereingefallen und hat dort die Zugangsdaten eingegeben. Damit wurde unwissentlich der Zugriff auf das Benutzerkonto ermöglicht.\n"
            + "Ich untersuche gerade, wie es dazu kommen konnte und wie wir das Portal wieder richtig absichern.\n"
            + "Hätten Sie Lust, mir zu Lernzwecken ein wenig über die Schulter zu schauen und mich bei einigen Aufgaben zu unterstützen? So bekommen Sie einen kleinen Einblick in die praktische IT-Sicherheit.",
    ],
    accept: "Na klar. Das klingt auf jeden Fall echt interessant.",
    decline: "Tut mir leid, aber ich habe dafür leider gerade keine Zeit. Vielleicht komme ich später nochmal wieder.",
    declined: "Kein Problem. Vielleicht haben Sie später noch Zeit und Interesse. Ich bin jedenfalls noch eine Weile mit der Untersuchung beschäftigt.",
    // Phase 2, first part, still in room 103; the last sentences are new (room 108).
    accepted:
        "Ausgezeichnet! Dann gehen wir die einzelnen Schritte gemeinsam durch. Ich erkläre Ihnen jeweils, worauf es ankommt. Die Aufgaben dürfen Sie aber selbst übernehmen – schließlich sollen Sie dabei auch etwas lernen.\n"
        + "Beginnen wir mit dem Ursprung des Problems. Der Mitarbeitende hat eine E-Mail erhalten, die angeblich von unserem IT-Support stammt. "
        + "Darin wurde zur Bestätigung der Zugangsdaten aufgefordert, da es angeblich ein Problem mit dem Benutzerkonto gäbe. Leider wurde der enthaltene Link angeklickt und die Zugangsdaten auf der verlinkten Seite eingegeben.\n"
        + "Die Unterlagen liegen am Arbeitsplatz des Mitarbeitenden in Raum 108. Treffen Sie mich dort!",
    acceptedButton: "Auf nach Raum 108!",
    // Not in the description: Lucas appears.
    lucasHello: "Hey, ich bin's, Lucas (mit c)! Ich hab gehört, du hilfst Frau Lovelace. Ich komm mit. Wenn du nicht weiterweißt, sprich mich einfach an (Rechtsklick).",
    // Phase 2 in room 108.
    findMail:
        "Ich habe die Nachricht hier irgendwo ausgedruckt. Finden und schauen Sie sich die Nachricht einmal genau an. Können Sie mir sagen, woran man hätte erkennen können, dass es sich um eine gefälschte E-Mail handelt?"
        + HINT("Rechtsklick auf den Ausdruck zeigt die E-Mail. Danach Frau Lovelace ansprechen."),
    mailTitle: "Ausgedruckte E-Mail",
    mail: MAIL,
    mailButton: "Weglegen",
    // Not in the description.
    mailBefore: "Ein Stapel Papier. Nichts Besonderes, scheint es.",
    phishingTitle: "Woran erkennt man die gefälschte Mail?",
    phishingQuestion: "Haben Sie eine Idee, woran man die gefälschte Mail hätte erkennen können? (Mehrere Antworten möglich)",
    phishingSubmit: "Antworten",
    phishingWrong: (found) => `Das ist leider noch nicht ganz korrekt. Sie haben allerdings bereits ${found} ${found === 1 ? "Element" : "Elemente"} korrekt erkannt. Versuchen Sie es gleich nochmal.`,
    phishingRight: [
        "Ganz genau! Die Absenderadresse und der Link passen nicht zu den offiziellen Seiten der Hochschule. Außerdem sollte man grundsätzlich misstrauisch werden, wenn man per E-Mail zur Eingabe persönlicher Zugangsdaten aufgefordert wird.\n"
            + "Auch die angedrohte Kontosperrung soll Druck erzeugen, damit man möglichst schnell handelt, ohne die Nachricht zu überprüfen.",
        "Solche Nachrichten nennt man Phishing-Mails. Dabei versuchen Angreifer, vertrauliche Informationen wie Passwörter zu stehlen. Leider hat der Mitarbeitende diese Warnzeichen nicht erkannt.\n"
            + "Sehen wir uns nun an, was mit den Zugangsdaten passiert ist.",
    ],
    // Phase 3, in room 108 ("Gehen Sie einmal dorthin" becomes "Schauen Sie sich hier um").
    oldPasswordIntro:
        "Nachdem der Mitarbeitende die Zugangsdaten eingegeben hatte, konnte der Angreifer diese für den Zugriff auf Campus Dual verwenden.\n"
        + "Zusätzlich war das verwendete Passwort nicht besonders sicher. Ich habe einige Hinweise dazu direkt hier am Schreibtisch gefunden.\n"
        + "Schauen Sie sich einmal um und versuchen auch Sie, das ursprüngliche Passwort anhand dieser Informationen zu rekonstruieren."
        + HINT("Unter der Tastatur liegt ein Zettel (Rechtsklick). Danach Frau Lovelace ansprechen."),
    noteTitle: "Zettel unter der Tastatur",
    note: "Portal + Raum + !",
    noteButton: "Zurücklegen",
    // Not in the description.
    noteBefore: "Ein Zettel. Vielleicht wird er später noch wichtig.",
    oldPasswordTitle: "Altes Passwort",
    oldPasswordQuestion: "Na, wie lautet das Passwort?\nGeben Sie entweder das Passwort ein oder „1“, wenn Sie abbrechen und sich erneut umschauen möchten.",
    oldPasswordPlaceholder: "Passwort",
    oldPasswordWrong: "Das war noch nicht ganz richtig. Aber versuchen Sie es doch einfach nochmal oder schauen Sie sich nochmal um.",
    oldPasswordRight:
        "Richtig! Das war tatsächlich das verwendete Passwort.\n"
        + "Es besteht aus einem leicht bekannten Begriff und einer Raumzahl, die sich mit etwas Recherche herausfinden lässt. Dadurch ist es relativ leicht zu erraten.",
    // Phase 4 ("drei" becomes "fünf": there are five suggestions).
    newPasswordQuestion:
        "Ein Passwort sollte möglichst nicht aus Informationen bestehen, die andere Personen kennen oder leicht herausfinden können. Wir sollten den Zugang also durch ein deutlich sichereres Passwort ersetzen.\n"
        + "Ich habe dafür fünf neue Passwortvorschläge vorbereitet. Welches davon halten Sie für am sichersten?",
    newPasswordTitle: "Neues Passwort",
    newPasswordWrong: [
        "Dieses Passwort ist viel zu kurz. Selbst die Kombination aus Buchstaben, Zahlen und einem Sonderzeichen macht es nicht sicher. Die Länge eines Passworts spielt eine besonders wichtige Rolle. Es ist somit nicht das sicherste Passwort, also versuchen Sie es erneut.",
        "Das sieht auf den ersten Blick durchaus sicher aus. Allerdings enthält es den Namen unseres Hochschulportals und eine naheliegende Jahreszahl. Solche Informationen lassen sich relativ leicht erraten und sollten deswegen für ein Passwort nicht gewählt werden. Es ist somit nicht das sicherste Passwort, also versuchen Sie es erneut.",
        "Hier wurden Buchstaben durch Zahlen ersetzt und verschiedene Groß- und Kleinschreibungen verwendet. Das macht das Passwort aber nicht automatisch sicher. Das Wort Sommer und die Jahreszahl sind weiterhin leicht vorhersehbar. Es ist somit nicht das sicherste Passwort, also versuchen Sie es einfach erneut.",
        undefined,
        "Dieses Passwort enthält verschiedene Zeichenarten. Allerdings können Abkürzungen oder persönliche Bezüge ein Passwort leichter vorhersehbar machen. Denn DHSN ist die Abkürzung der „Dualen Hochschule Sachsen“ und diese liegt in Sachsen. Es ist somit nicht das sicherste Passwort, also versuchen Sie es einfach erneut.",
    ],
    tryAgain: "Nochmal versuchen",
    newPasswordRight: [
        "Sehr gut! Sie haben sich für das richtige Passwort entschieden. Nebel-Kr@nich-7!Mos@ik ist von den fünf Möglichkeiten die sicherste Wahl. Aber schauen wir uns die anderen Passwörter einmal genauer an. Da gibt es nämlich einige interessante Unterschiede.",
        "„Mia7!“ ist viel zu kurz, auch die Kombination aus Buchstaben, Zahlen und einem Sonderzeichen macht es nicht sicher, denn gerade die Länge spielt bei einem Passwort eine besonders wichtige Rolle.\n"
            + "„CampusDual2026!“ sieht auf den ersten Blick schon besser aus, aber es enthält den Namen des Hochschulportals und eine naheliegende Jahreszahl, was sich relativ leicht erraten lässt.",
        "„S0mmEr2026!“ ersetzt Buchstaben durch Zahlen und verwendet verschiedene Groß- und Kleinschreibungen. Doch das macht das Passwort nicht automatisch sicher, wenn der Rest trotzdem leicht vorhersehbar ist.\n"
            + "„S@ch5enDHSN#“ enthält ebenfalls verschiedene Zeichenarten, jedoch können Abkürzungen (Sachsen = Standort; DHSN = Duale Hochschule Sachsen) oder persönliche Bezüge ein Passwort leichter vorhersehbar machen.",
        "Somit ist „Nebel-Kr@nich-7!Mos@ik“ tatsächlich das sicherste Passwort, da es deutlich länger ist und mehrere unterschiedliche Bestandteile kombiniert, wodurch es wesentlich schwieriger zu erraten ist.\n"
            + "Sie sehen also: Ein sicheres Passwort sollte möglichst lang und schwer vorhersehbar sein. Sonderzeichen und Zahlen können dabei helfen, ersetzen aber keine ausreichende Länge. Diese ist ein besonders wichtiger Faktor für die Sicherheit eines Passworts.",
        "Verwenden Sie außerdem für verschiedene Konten unterschiedliche Passwörter. So verhindern Sie, dass ein einzelner bekannt gewordener Zugang gleich mehrere Ihrer Konten gefährdet. Ein Passwortmanager kann dabei helfen, lange und einzigartige Passwörter sicher aufzubewahren.\n"
            + "Damit haben wir den Zugang des Mitarbeitenden deutlich besser abgesichert. Gute Arbeit! Allerdings müssen wir uns noch um den Zugriff auf die Server kümmern.",
    ],
    // Phase 5.
    caesarQuestion:
        "Moment, hier ist noch etwas Interessantes! Bei der Untersuchung des Systems habe ich eine verschlüsselte Nachricht entdeckt.\n"
        + "Ich vermute, dass sich darin ein weiterer Hinweis befindet. Die Verschlüsselung sieht auch nach der einfachen Caesar-Verschlüsselung aus. Können Sie versuchen, die Nachricht zu entschlüsseln? Ich glaube, dass hier einfach jeder Buchstabe im Alphabet um drei Stellen nach hinten verschoben wurde.\n\n"
        + `Verschlüsselte Nachricht: ${CAESAR_MESSAGE}`,
    caesarTitle: "Verschlüsselte Nachricht",
    caesarLabel: `Verschlüsselte Nachricht: ${CAESAR_MESSAGE}\nWie lautet die Nachricht?`,
    caesarPlaceholder: "Lösungswort",
    caesarAnswerButton: "Lösung eingeben",
    caesarWrong: "Das ist leider noch nicht ganz korrekt. Überprüfen Sie nochmal die Buchstaben und für welchen anderen Buchstaben sie nach dem Alphabet stehen.",
    caesarRight: [
        "Ausgezeichnet! Das Lösungswort lautet tatsächlich „Phantom“. Ob das wohl der Name des Hackers sein könnte? Jetzt können wir der Polizei auf jeden Fall einen Hinweis mitgeben. Das haben Sie super gemacht.",
        "Sie haben gerade eine einfache Form der Verschlüsselung kennengelernt: die Caesar-Verschlüsselung. Dabei werden Buchstaben nach einem festen Muster im Alphabet verschoben.\n"
            + "Moderne Verschlüsselungsverfahren sind natürlich deutlich komplexer. Das Grundprinzip, Informationen so zu verändern, dass sie nicht ohne Weiteres lesbar sind, ist aber ähnlich.",
        // Phase 6, first sentences; "Gehen Sie dafür zunächst in den Raum 110" becomes "Ich gehe schon einmal vor".
        "Dann sollten wir uns jetzt aber wirklich noch den Serverraum ansehen. Dort können wir prüfen, welche Verbindung der Angreifer genutzt hat. Ich gehe schon einmal vor in den Serverraum 110. Treffen Sie mich dort!",
    ],
    caesarDoneButton: "Auf zum Serverraum!",
    // Phase 6, in room 110.
    serverRoom:
        "Hier sind wir also. Der Angreifer hat eine zusätzliche Verbindung zum Netzwerk hergestellt. Diese müssen wir finden und unterbrechen.\n"
        + "Sehen Sie sich zunächst die Netzwerkübersicht an. Welche der aufgeführten Verbindungen gehört Ihrer Meinung nach nicht zu unserem regulären Netzwerk?\n"
        + "Finden Sie den richtigen Server und schalten Sie diesen ab, indem Sie den richtigen Schalter betätigen."
        + HINT("Rechtsklick auf den Monitor zeigt die Netzwerkübersicht, Rechtsklick auf einen Server schaltet ihn ab."),
    networkTitle: "Netzwerkübersicht",
    network: "Verbindung – Status\n\nServer A – Hochschulportal: intern\nServer B – PhantomWarHier: extern\nServer C – Datenbank: intern\nServer D – Verwaltung: intern",
    // Not in the description.
    networkBefore: "Ein Monitor. Er zeigt gerade nichts Wichtiges.",
    serverWrong: "Oh nein. Das war leider nicht der korrekte Schalter. Den dürfen Sie nicht ausschalten, denn die Verbindung ist für unsere Hochschule wichtig. Versuchen Sie erneut, den korrekten Schalter umzulegen.",
    // Not in the description: a server clicked while the quest runs, before task 5.
    serverNotYet: "Frau Lovelace möchte die Server erst gemeinsam mit dir ansehen.",
    serverRight: [
        "Richtig erkannt! Die unbekannte Verbindung gehört nicht zu unserem regulären Netzwerk.\n"
            + "Und diese Verbindung haben Sie erfolgreich unterbrochen. Damit haben Sie zunächst verhindert, dass der Angreifer über diesen Zugang weiterhin auf das System zugreifen kann.\n"
            + "Nun sollten wir als letzten Schritt das Netzwerk aber noch zusätzlich absichern. Dafür benötigen wir eine Firewall.",
        // Phase 7.
        "Eine Firewall überwacht den ein- und ausgehenden Netzwerkverkehr und kann unerlaubte Verbindungen blockieren.\n"
            + "Der zentrale Schalter für unsere Firewall befindet sich hier im Serverraum. Ich habe allerdings gerade nicht mehr im Kopf, wo genau er angebracht wurde. Suchen Sie für mich bitte den weiteren Schalter und legen Sie auch diesen um."
            + HINT("Ein Hebel, irgendwo versteckt im Serverraum."),
    ],
    firewallSearch: "Suchen Sie bitte noch den Schalter für die Firewall hier im Serverraum und legen Sie ihn um.",
    // Phase 7 end and phase 8.
    firewallFound: [
        "Da ist er ja! Sehr gut gefunden.\n"
            + "Mit der Aktivierung der Firewall haben wir eine weitere Schutzmaßnahme eingerichtet. Sie hilft dabei, unerlaubte Netzwerkverbindungen zu erkennen und zu blockieren.\n"
            + "Damit haben wir die wichtigsten Schritte zur Absicherung des Portals erledigt.",
        "Das haben Sie wirklich gut gemacht! Dank Ihrer Unterstützung konnten wir den Sicherheitsvorfall untersuchen und wichtige Schutzmaßnahmen umsetzen.\n"
            + "Wir haben uns mit Phishing, Passwortsicherheit, Verschlüsselung und Netzwerksicherheit beschäftigt. Das sind alles wichtige Bestandteile der IT-Sicherheit.",
        "Sie sehen also: Informatik besteht nicht nur aus Programmieren. Gerade der Schutz von Daten und Systemen spielt eine große Rolle.\n"
            + "Ich hoffe, Sie konnten einen kleinen Einblick in diesen Studiengang gewinnen. Vielen Dank für Ihre Unterstützung und weiterhin viel Erfolg auf Ihrem Weg!",
    ],
    farewellButton: "Auf Wiedersehen!",
    // Lucas' hints ("Hilfestellung Lucas"); the Caesar hint says "zurückgehen" (see plan F14).
    lucasHints: {
        phishing: "Du solltest bei der E-Mail besonders auf den Absender, den Link, die Formulierung und auch die Angabe der Daten achten.",
        oldPassword: "Das Portal ist hier bestimmt Campus Dual, wobei auch einfach die Kurzform Campus oder CD verwendet werden kann.",
        caesar: "Du musst für jeden Buchstaben im Alphabet 3 Stellen zurückgehen. Beispiele:\n- S wird zu P\n- F wird zu C\n- Z wird zu W",
    },
    lucasHintButton: "Danke, Lucas!",
    // Not in the description: Lucas when he has no hint.
    lucasNoHint: {
        newPassword: "Bei Passwörtern zählt vor allem die Länge. Den Rest schaffst du allein!",
        server: "Frau Lovelace wartet im Serverraum 110. Schau dir dort die Netzwerkübersicht auf dem Monitor an.",
        firewall: "Der Firewall-Schalter muss hier irgendwo im Serverraum sein. Schau mal in die Ecken!",
        office: "Frau Lovelace wartet in Raum 108, am Arbeitsplatz des Mitarbeitenden.",
    },
    // Before and after. Not in the description.
    done: "Schön, Sie wiederzusehen! Campus Dual ist dank Ihrer Hilfe wieder sicher.",
    questFinished: "Quest abgeschlossen: Gefahr aus dem Netz",
    // Retake ("Nachprüfung") after the quest. Not in the description.
    retakeOffer: (count) =>
        "Schön, Sie wiederzusehen! Campus Dual ist dank Ihrer Hilfe wieder sicher.\n"
        + `Bei ${count === 1 ? "einer Aufgabe" : `${count} Aufgaben`} haben Sie noch nicht die volle Punktzahl. Möchten Sie eine Nachprüfung machen? Für jede bestandene Nachprüfung bekommen Sie die fehlenden ECTS.`,
    retakeNames: {
        phishing: "Phishing-Mail",
        oldPassword: "Altes Passwort",
        newPassword: "Neues Passwort",
        caesar: "Verschlüsselte Nachricht",
        server: "Unbekannte Verbindung",
    },
    retakeButton: (name, ects) => `Nachprüfung: ${name} (+${ects} ECTS)`,
    retakeNo: "Nein, danke.",
    retakeTitle: "Nachprüfung",
    retakeOldPassword: "Auf dem Zettel stand: „Portal + Raum + !“.\nWie lautete das alte Passwort?",
    retakeNewPassword: "Welches dieser Passwörter ist am sichersten?",
    retakeServer: "Welcher Server gehörte nicht zu unserem regulären Netzwerk?",
    retakeRight: "Ausgezeichnet, das ist richtig! Damit haben Sie bei dieser Aufgabe die volle Punktzahl.",
    retakeWrong: "Das ist leider noch nicht richtig. Sie können die Nachprüfung jederzeit wiederholen.",
    retakePassedTitle: "Bestanden!",
    retakePassedSubtitle: (ects) => `Nachprüfung · +${ects} ECTS`,
    // The end on the screen, like the other quests (e.g. "Hitze-Hilfe"): a short big title with the ECTS as subtitle,
    // and the questlog entry "abgeschlossen" for a few seconds. Not in the description.
    rewardTitle: "Geschafft!",
    rewardSubtitle: (ects) => `Gefahr aus dem Netz · +${ects} ECTS`,
    questlogCompletedTitle: "Gefahr aus dem Netz abgeschlossen",
    questlogCompleted: (ects) => `Campus Dual ist wieder sicher · +${ects} ECTS`,
};

// Saved in the world, once per world (single player), see docs/Speicherung.md.
const STATE_PROPERTY = "dhsn:quest_net_threat";
// Set by the setup menu; ends with _map_layout, so /scriptevent dhsn:map_cleanup keeps it.
const MAP_LAYOUT_PROPERTY = "dhsn:net_threat_map_layout";
// Marks the requirement "Operation Erstsemester" as fulfilled for this quest only (the test setup sets it; for
// testing in the real map: button in the setup menu). The student ID is still needed.
// /scriptevent dhsn:map_cleanup deletes it, so the handed-out map keeps the check.
const REQUIREMENT_PROPERTY = "dhsn:net_threat_requirement_override";


// Values the setup menu saves and their names in the menu. The layout is complete when all of them are set.
export const MAP_VALUES = {
    lecturer_home: "Platz der Dozentin in Raum 103",
    lecturer_office: "Platz der Dozentin in Raum 108",
    mail: "Ausgedruckte E-Mail",
    note: "Passwort-Zettel",
    server_room: "Serverraum 110 (Ecken)",
    lecturer_server_room: "Platz der Dozentin in Raum 110",
    monitor: "Monitor",
    server_a: "Server A",
    server_b: "Server B",
    server_c: "Server C",
    server_d: "Server D",
    lever: "Firewall-Hebel",
};

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function chat(target, text) {
    target.sendMessage(`§e${text}`);
}

function readJson(id) {
    return parseJson(id, world.getDynamicProperty(id));
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const sameBlock = (a, b) => Math.floor(a.x) === Math.floor(b.x) && Math.floor(a.y) === Math.floor(b.y) && Math.floor(a.z) === Math.floor(b.z);

function getDimension(layout) {
    return world.getDimension(layout.dimension ?? "minecraft:overworld");
}

// --------------------------------------------------
// LAYOUT (setup menu)
// --------------------------------------------------

/** @returns {Record<string, any>} The values saved by the setup menu (quests/net-threat-setup.js). */
function readMapValues() {
    const values = readJson(MAP_LAYOUT_PROPERTY);
    return values && typeof values === "object" ? values : {};
}

/** @returns {string[]} Menu names of the values that are still missing. */
function missingMapValues(values) {
    return Object.keys(MAP_VALUES).filter((key) => !values[key]).map((key) => MAP_VALUES[key]);
}

/** @returns {NetThreatLayout | undefined} The layout from the setup menu values, or undefined while values are missing. */
function getLayout() {
    const values = readMapValues();
    if (missingMapValues(values).length > 0) return undefined;
    return {
        dimension: values.dimension ?? "minecraft:overworld",
        lecturerPlaces: { home: values.lecturer_home, office: values.lecturer_office, serverRoom: values.lecturer_server_room },
        mail: values.mail,
        note: values.note,
        serverRoom: values.server_room,
        monitor: values.monitor,
        servers: { A: values.server_a, B: values.server_b, C: values.server_c, D: values.server_d },
        lever: values.lever,
    };
}

/** @returns {Record<string, any>} A copy of the values saved by the setup menu. */
export function getNetThreatMapValues() {
    return readMapValues();
}

/** @returns {string[]} Menu names of the values the setup menu still has to set. */
export function getMissingNetThreatMapValues() {
    return missingMapValues(readMapValues());
}

/**
 * Saves values of the setup menu (merged into the saved ones; undefined deletes a value).
 * @param {Record<string, any>} changes
 */
export function setNetThreatMapValues(changes) {
    const values = { ...readMapValues(), ...changes };
    for (const key of Object.keys(values)) if (values[key] === undefined) delete values[key];
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, Object.keys(values).length > 0 ? JSON.stringify(values) : undefined);
    applyLayout();
}

/** Deletes all values of the setup menu. The tag on the lecturer stays. */
export function clearNetThreatMapValues() {
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, undefined);
    applyLayout();
}

/** The area around Lovelace's place in room 103 in which she speaks to the player. */
function greetingArea(layout) {
    const { x, y, z } = layout.lecturerPlaces.home.location;
    return { from: { x: x - GREETING_RADIUS, y: y - 1, z: z - GREETING_RADIUS }, to: { x: x + GREETING_RADIUS, y: y + 3, z: z + GREETING_RADIUS } };
}

/**
 * Checks the blocks at the saved places, for the button "Aufbau prüfen" of the setup menu.
 * @returns {string[]} One line per problem; empty if everything fits.
 */
export function checkNetThreatMapValues() {
    const values = readMapValues();
    const problems = [];
    let dimension;
    try {
        dimension = world.getDimension(values.dimension ?? "minecraft:overworld");
    } catch {
        return ["Unbekannte Dimension."];
    }
    const expect = (key, accepts, what) => {
        if (!values[key]) return;
        try {
            const block = dimension.getBlock(values[key]);
            if (!block) problems.push(`${MAP_VALUES[key]}: nicht geladen, bitte näher hingehen.`);
            else if (!accepts(block.typeId)) problems.push(`${MAP_VALUES[key]}: dort ist ${block.typeId}, erwartet: ${what}.`);
        } catch {
            problems.push(`${MAP_VALUES[key]}: nicht geladen, bitte näher hingehen.`);
        }
    };
    expect("mail", (typeId) => typeId !== "minecraft:air", "ein Block (nicht Luft)");
    expect("note", (typeId) => typeId !== "minecraft:air", "ein Block (nicht Luft)");
    expect("monitor", (typeId) => typeId !== "minecraft:air", "ein Block (nicht Luft)");
    for (const letter of SERVERS) expect(`server_${letter.toLowerCase()}`, (typeId) => typeId === SERVER_BLOCKS[letter], SERVER_BLOCKS[letter]);
    expect("lever", (typeId) => typeId === "minecraft:lever", "Hebel");

    if (values.server_room) {
        const room = createArea(values.server_room.from, values.server_room.to);
        const inside = ["lecturer_server_room", "monitor", "server_a", "server_b", "server_c", "server_d", "lever"];
        for (const key of inside) {
            const location = key.startsWith("lecturer") ? values[key]?.location : values[key];
            if (location && !isInArea(room, location)) problems.push(`${MAP_VALUES[key]} liegt nicht im Serverraum (Ecken prüfen).`);
        }
        for (const key of ["lecturer_home", "lecturer_office"]) {
            if (values[key] && isInArea(room, values[key].location)) problems.push(`${MAP_VALUES[key]} liegt im Serverraum.`);
        }
    }
    const lecturers = findLecturers();
    if (lecturers.length === 0) problems.push("Keine Dozentin: im Menü „Dozentin (NPC ansehen)“ setzen.");
    if (lecturers.length > 1) problems.push(`${lecturers.length} NPCs tragen den Tag der Dozentin; es darf nur einer sein.`);
    return problems;
}

// --------------------------------------------------
// QUEST STATE (once per world)
// --------------------------------------------------

/**
 * @typedef {object} QuestState
 * @property {"phishing" | "oldPassword" | "newPassword" | "caesar" | "server" | "firewall" | "done"} phase The current
 *     task; "done" when finished. No state: not started (declining saves nothing).
 * @property {Record<string, number>} mistakes Wrong answers per task.
 * @property {Record<string, boolean>} hints Lucas' hint used, per task.
 * @property {boolean} readMail The printed mail was read.
 * @property {boolean} readNote The password note was read.
 * @property {boolean} greetedServerRoom Lovelace has spoken in room 110.
 * @property {"home" | "office" | "serverRoom"} [lecturerAt] Where Lovelace stands. She changes the room only after the
 *     button of her last page ("Auf nach Raum 108", "Auf zum Serverraum!", the farewell), not when the task changes.
 * @property {boolean} [rewarded] Only with "done": the ECTS were given.
 * @property {number} [ectsGiven] ECTS given so far (at the end and by passed retakes).
 * @property {Record<string, boolean>} [retaken] Tasks whose retake ("Nachprüfung") after the quest was passed.
 * @property {number} [ectsScheme] ECTS_SCHEME when the ECTS were given; older saves used other ECTS per task.
 */

// The ECTS rules of dhsn-minecraft-assets#193. Saves rewarded under the old rules (2 per task, 6 to 12) get no ECTS
// afterwards (plan F10): their "ectsGiven" is set to the new grade once.
const ECTS_SCHEME = 2;

const PHASES = [...TASKS, "done"];

/** @returns {QuestState | undefined} */
function readState() {
    const state = readJson(STATE_PROPERTY);
    if (!state || typeof state !== "object" || !PHASES.includes(state.phase)) return undefined;
    const full = { mistakes: {}, hints: {}, retaken: {}, readMail: false, readNote: false, greetedServerRoom: false, ...state };
    // ECTS given so far; older saves without the number gave the grade without retakes.
    if (typeof full.ectsGiven !== "number") full.ectsGiven = full.rewarded ? gradeEcts({ ...full, retaken: {} }) : 0;
    if (full.rewarded && full.ectsScheme !== ECTS_SCHEME) {
        full.ectsGiven = Math.max(full.ectsGiven, gradeEcts(full));
        full.ectsScheme = ECTS_SCHEME;
        writeState(full);
    }
    return full;
}

/** @param {QuestState | undefined} state */
function writeState(state) {
    world.setDynamicProperty(STATE_PROPERTY, state ? JSON.stringify(state) : undefined);
}

const isRunning = (state) => state !== undefined && state.phase !== "done";

/** The room Lovelace stands in for a phase: 103 before and after the quest, 108 for tasks 1–4, 110 for tasks 5–6. */
function roomForPhase(phase) {
    if (phase === undefined || phase === "done") return "home";
    return phase === "server" || phase === "firewall" ? "serverRoom" : "office";
}

/** Where Lovelace stands: the saved room (set after the button of her last page), otherwise the one of the phase. */
function lecturerPlaceFor(state, layout) {
    if (!state) return layout.lecturerPlaces.home;
    return layout.lecturerPlaces[state.lecturerAt ?? roomForPhase(state.phase)];
}

/**
 * The room Lovelace still has to go to when a room change was interrupted: the world was reloaded while the page with
 * "Auf nach Raum 108!", "Auf zum Serverraum!" or the farewell was open (the task was saved already, the move only
 * happens after the button). Otherwise undefined.
 * @returns {"home" | "office" | "serverRoom" | undefined}
 */
function pendingRoom(state) {
    if (!state?.lecturerAt) return undefined;
    const room = roomForPhase(state.phase);
    return state.lecturerAt !== room ? room : undefined;
}

/** Lovelace goes to another room: saved, black screen for the player, she is moved meanwhile (see fadeAndMove). */
function moveLecturer(player, room) {
    const state = readState();
    if (!state) return;
    writeState({ ...state, lecturerAt: room });
    fadeAndMove(player);
}

function requirementOverridden() {
    return world.getDynamicProperty(REQUIREMENT_PROPERTY) === true;
}

// --------------------------------------------------
// QUESTLOG
// --------------------------------------------------

/** @type {any} The entry of this quest in the shared questlog, if shown. */
let questlogEntry;

// Until this tick the questlog shows "Gefahr aus dem Netz abgeschlossen" (set by finish).
let completedShownUntil = 0;

/**
 * Shown while the quest runs: the finished goals in green and the current one. After the end, for a few seconds:
 * "Gefahr aus dem Netz abgeschlossen" with the ECTS.
 */
function updateQuestlog() {
    const state = readState();
    if (state?.phase === "done" && state.rewarded && system.currentTick < completedShownUntil) {
        const lines = [TEXTS.questlogCompleted(gradeEcts(state))];
        if (!questlogEntry) questlogEntry = questlog.createEntry({ title: TEXTS.questlogCompletedTitle, lines, order: 5 });
        else {
            if (questlogEntry.title !== TEXTS.questlogCompletedTitle) questlogEntry.title = TEXTS.questlogCompletedTitle;
            questlogEntry.lines = lines;
        }
        return;
    }
    if (!isRunning(state)) {
        if (questlogEntry) questlog.removeEntry(questlogEntry);
        questlogEntry = undefined;
        return;
    }
    const current = TASKS.indexOf(state.phase);
    const lines = [TEXTS.objective];
    TASKS.forEach((task, index) => {
        if (index < current) lines.push(`§a${TEXTS.goals[task]}§r`);
        if (index === current) lines.push(TEXTS.goals[task]);
    });
    // Where Lovelace actually stands (she changes the room only after the button of her last page).
    const room = state.lecturerAt ?? roomForPhase(state.phase);
    if (room !== "home") lines.push(`§7${room === "serverRoom" ? TEXTS.whereServerRoom : TEXTS.whereOffice}§r`);
    if (questlogEntry) {
        if (questlogEntry.title !== TEXTS.questTitle) questlogEntry.title = TEXTS.questTitle;
        questlogEntry.lines = lines;
    } else questlogEntry = questlog.createEntry({ title: TEXTS.questTitle, lines, order: 5 });
}

// --------------------------------------------------
// LOVELACE AND LUCAS IN THE WORLD
// --------------------------------------------------

function findLecturers() {
    const found = new Map();
    for (const id of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"]) {
        try {
            for (const entity of world.getDimension(id).getEntities({ tags: [LECTURER_TAG] })) found.set(entity.id, entity);
        } catch {
            // Dimension not available.
        }
    }
    return [...found.values()];
}

/** Lucas entities of this quest, in every dimension (also without a layout, so a reset can always remove them). */
function findLucases() {
    const found = [];
    for (const id of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"]) {
        try {
            found.push(...world.getDimension(id).getEntities({ tags: [LUCAS_TAG] }));
        } catch {
            // Dimension not available.
        }
    }
    return found;
}

/** Lucas leaves: every Lucas of this quest is removed and the players this quest made him follow lose the tag. */
function removeLucas() {
    for (const lucas of findLucases()) {
        try {
            lucas.triggerEvent("dhsn:stop_following");
            lucas.remove();
        } catch {
            // Already gone.
        }
    }
    for (const p of world.getAllPlayers()) {
        if (!p.hasTag(OWN_FOLLOW_TAG)) continue;
        p.removeTag(FOLLOW_TAG);
        p.removeTag(OWN_FOLLOW_TAG);
    }
}

/** Puts Lovelace to her place for the current phase, if she is loaded and not there yet. */
function placeLecturer(layout, state) {
    const place = lecturerPlaceFor(state, layout);
    for (const lecturer of findLecturers()) {
        try {
            if (lecturer.nameTag !== LECTURER_NAME) lecturer.nameTag = LECTURER_NAME;
            if (lecturer.dimension.id === getDimension(layout).id && distance(lecturer.location, place.location) < 1.5) continue;
            /** @type {import("@minecraft/server").TeleportOptions} */
            const options = { dimension: getDimension(layout) };
            if (place.facing) options.facingLocation = place.facing;
            lecturer.teleport(place.location, options);
        } catch (error) {
            console.warn(`[net-threat] Could not move the lecturer: ${error}`);
        }
    }
}

/**
 * Lucas is there and follows the player while Lovelace is away from room 103: from "Auf nach Raum 108" until her
 * farewell. Otherwise he is gone.
 */
function placeLucas(layout, state, player) {
    const lecturerRoom = state ? state.lecturerAt ?? roomForPhase(state.phase) : "home";
    if (lecturerRoom === "home") {
        removeLucas();
        return;
    }
    const lucases = findLucases();
    if (!player?.isValid || player.dimension.id !== getDimension(layout).id) return;
    if (!player.hasTag(FOLLOW_TAG)) {
        player.addTag(FOLLOW_TAG);
        player.addTag(OWN_FOLLOW_TAG);
    }

    let lucas = lucases[0];
    for (const extra of lucases.slice(1)) extra.remove();
    const beside = { x: player.location.x + 1, y: player.location.y, z: player.location.z + 1 };
    try {
        if (!lucas) {
            lucas = player.dimension.spawnEntity(LUCAS_ENTITY, beside);
            lucas.addTag(LUCAS_TAG);
            lucas.nameTag = LUCAS_NAME;
            lucas.triggerEvent("dhsn:start_following");
        } else if (distance(lucas.location, player.location) > LUCAS_MAX_DISTANCE) {
            lucas.teleport(beside);
        }
        if (lucas.nameTag !== LUCAS_NAME) lucas.nameTag = LUCAS_NAME;
    } catch (error) {
        console.warn(`[net-threat] Could not place Lucas: ${error}`);
    }
}

/**
 * Brings the world in line with the saved state: Lovelace's place, Lucas, the questlog, the listeners and pending ECTS.
 * Called regularly and after every change, so nothing is lost if a step was interrupted (unloaded area, the player
 * left, /reload).
 */
function reconcile() {
    try {
        const layout = getLayout();
        let state = readState();
        // The farewell page was interrupted (world reloaded): no dialog is open any more, so Lovelace goes home now.
        if (state?.phase === "done" && pendingRoom(state) === "home" && playersInDialog.size === 0) {
            writeState({ ...state, lecturerAt: "home" });
            state = readState();
        }
        updateQuestlog();
        if (!layout) {
            // Without places (e.g. after "Alles löschen") the quest cannot go on: Lucas leaves.
            removeLucas();
            return;
        }
        const player = world.getAllPlayers()[0];
        placeLecturer(layout, state);
        placeLucas(layout, state, player);
        if (state?.phase === "done" && !state.rewarded && player) finish(player);
        else if (state?.phase === "done" && player && gradeEcts(state) > state.ectsGiven) giveRetakeEcts(player);
    } catch (error) {
        console.warn(`[net-threat] Reconcile failed: ${error}`);
    }
}

/** Black screen for a moment; Lovelace changes her place meanwhile (reconcile). */
function fadeAndMove(player) {
    try {
        player.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: { fadeInTime: 0.3, holdTime: 0.6, fadeOutTime: 0.4 } });
    } catch {
        // Fading is only decoration.
    }
    system.runTimeout(() => reconcile(), 8);
}

// --------------------------------------------------
// DIALOGS
// --------------------------------------------------

/** Players with an open dialog of this quest; a second click does not open a second one. */
const playersInDialog = new Set();

async function inDialog(player, run) {
    if (playersInDialog.has(player.id)) return;
    playersInDialog.add(player.id);
    try {
        await run();
    } finally {
        playersInDialog.delete(player.id);
        // The end on the screen waits until no dialog is open (see celebrate).
        if (pendingCelebration && player.isValid) celebrate(player);
    }
}

/** A page with one button. Resolves to true if the button was pressed (not closed). */
async function page(player, title, body, button) {
    const response = await showForm(player, new ActionFormData().title(title).body(body).button(button));
    return response?.selection === 0;
}

/** Several pages of Lovelace; the last one with `lastButton`. Resolves to true if all were read. */
async function lecturerPages(player, bodies, lastButton) {
    for (const [index, body] of bodies.entries()) {
        if (!(await page(player, TEXTS.lecturerName, body, index === bodies.length - 1 ? lastButton : TEXTS.next))) return false;
    }
    return true;
}

/** Changes the state if the phase is still `phase` (the player may have reset or skipped meanwhile). */
function updateState(phase, change) {
    const state = readState();
    if (state?.phase !== phase) return undefined;
    change(state);
    writeState(state);
    return state;
}

function addMistake(phase) {
    updateState(phase, (state) => {
        state.mistakes[phase] = (state.mistakes[phase] ?? 0) + 1;
    });
}

function advance(phase, next) {
    const state = updateState(phase, (s) => {
        s.phase = next;
    });
    updateQuestlog();
    return state !== undefined;
}

/** Phase 1: Lovelace in room 103 offers the quest. */
async function offerQuest(player) {
    const requirement = checkStudentRequirement(player, { skipOperationFreshman: requirementOverridden() });
    if (!requirement.ok) {
        await page(player, TEXTS.lecturerName, requirement.text, TEXTS.close);
        return;
    }
    if (!(await page(player, TEXTS.lecturerName, TEXTS.offer[0], TEXTS.next))) return;
    const response = await showForm(player, new ActionFormData().title(TEXTS.lecturerName).body(TEXTS.offer[1]).button(TEXTS.accept).button(TEXTS.decline));
    if (readState()) return; // Started meanwhile (e.g. skip command).
    if (response?.selection !== 0) {
        if (response?.selection === 1) await page(player, TEXTS.lecturerName, TEXTS.declined, TEXTS.close);
        return;
    }
    writeState({ phase: "phishing", mistakes: {}, hints: {}, readMail: false, readNote: false, greetedServerRoom: false, lecturerAt: "home" });
    applyLayout(); // Blocks the servers while the quest runs.
    // She goes to room 108 only after "Auf nach Raum 108" (or when the page is closed, so she never stays behind).
    await page(player, TEXTS.lecturerName, TEXTS.accepted, TEXTS.acceptedButton);
    moveLecturer(player, "office");
    greetFromLucasSoon(player);
}

/** Lucas introduces himself a moment after Lovelace left for room 108 (he appears with her move). */
function greetFromLucasSoon(player) {
    system.runTimeout(() => {
        if (isRunning(readState()) && player.isValid) inDialog(player, () => page(player, TEXTS.lucasName, TEXTS.lucasHello, TEXTS.close));
    }, 30);
}

/**
 * Talking to Lovelace after an interrupted room change: she shows the last page again and goes after its button, so
 * the player also learns again where to go. Returns true if it handled the talk.
 */
async function resumeRoomChange(player, state) {
    const room = pendingRoom(state);
    if (room === "office") {
        await page(player, TEXTS.lecturerName, TEXTS.accepted, TEXTS.acceptedButton);
        moveLecturer(player, "office");
        greetFromLucasSoon(player);
        return true;
    }
    if (room === "serverRoom") {
        await page(player, TEXTS.lecturerName, TEXTS.caesarRight[TEXTS.caesarRight.length - 1], TEXTS.caesarDoneButton);
        moveLecturer(player, "serverRoom");
        return true;
    }
    return false;
}

/** Task 1 at Lovelace in room 108. */
async function askPhishing(player) {
    const state = readState();
    if (!state?.readMail) {
        await page(player, TEXTS.lecturerName, TEXTS.findMail, TEXTS.close);
        return;
    }
    const form = new ModalFormData().title(TEXTS.phishingTitle).label(`${TEXTS.mail}\n\n${TEXTS.phishingQuestion}`);
    for (const option of PHISHING_OPTIONS) form.toggle(option);
    form.submitButton(TEXTS.phishingSubmit);
    const response = await showForm(player, form);
    if (!response || readState()?.phase !== "phishing") return;
    // Labels give no value (undefined) in formValues; the toggles are the booleans, in order.
    const ticked = (response.formValues ?? []).filter((value) => typeof value === "boolean");
    const result = checkPhishing(ticked);
    if (!result.right) {
        addMistake("phishing");
        await page(player, TEXTS.lecturerName, TEXTS.phishingWrong(result.found), TEXTS.tryAgain);
        return;
    }
    if (!advance("phishing", "oldPassword")) return;
    if (!(await lecturerPages(player, TEXTS.phishingRight, TEXTS.next))) return;
    await page(player, TEXTS.lecturerName, TEXTS.oldPasswordIntro, TEXTS.close);
}

/** Task 2: the old password. */
async function askOldPassword(player) {
    if (!readState()?.readNote) {
        await page(player, TEXTS.lecturerName, TEXTS.oldPasswordIntro, TEXTS.close);
        return;
    }
    const response = await showForm(player, new ModalFormData().title(TEXTS.oldPasswordTitle).textField(TEXTS.oldPasswordQuestion, TEXTS.oldPasswordPlaceholder));
    if (!response || readState()?.phase !== "oldPassword") return;
    const result = checkOldPassword(String(response.formValues?.find((value) => typeof value === "string") ?? ""));
    if (result === "cancel") return;
    if (result === "wrong") {
        addMistake("oldPassword");
        await page(player, TEXTS.lecturerName, TEXTS.oldPasswordWrong, TEXTS.tryAgain);
        return;
    }
    if (!advance("oldPassword", "newPassword")) return;
    if (!(await page(player, TEXTS.lecturerName, TEXTS.oldPasswordRight, TEXTS.next))) return;
    await askNewPassword(player);
}

/** Task 3: the new password; wrong choices explain and ask again until right or closed. */
async function askNewPassword(player) {
    for (;;) {
        const form = new ActionFormData().title(TEXTS.newPasswordTitle).body(TEXTS.newPasswordQuestion);
        for (const password of NEW_PASSWORDS) form.button(password);
        const response = await showForm(player, form);
        if (response?.selection === undefined || readState()?.phase !== "newPassword") return;
        if (response.selection !== NEW_PASSWORD_RIGHT) {
            addMistake("newPassword");
            if (!(await page(player, TEXTS.lecturerName, TEXTS.newPasswordWrong[response.selection], TEXTS.tryAgain))) return;
            continue;
        }
        if (!advance("newPassword", "caesar")) return;
        if (!(await lecturerPages(player, TEXTS.newPasswordRight, TEXTS.next))) return;
        await askCaesar(player);
        return;
    }
}

/** Task 4: the Caesar cipher. */
async function askCaesar(player) {
    if (!(await page(player, TEXTS.lecturerName, TEXTS.caesarQuestion, TEXTS.caesarAnswerButton))) return;
    const response = await showForm(player, new ModalFormData().title(TEXTS.caesarTitle).textField(TEXTS.caesarLabel, TEXTS.caesarPlaceholder));
    if (!response || readState()?.phase !== "caesar") return;
    if (!checkCaesar(String(response.formValues?.find((value) => typeof value === "string") ?? ""))) {
        addMistake("caesar");
        await page(player, TEXTS.lecturerName, TEXTS.caesarWrong, TEXTS.tryAgain);
        return;
    }
    if (!advance("caesar", "server")) return;
    applyLayout(); // The servers are switched on for task 5.
    // She goes to room 110 only after "Auf zum Serverraum!" (or when the pages are closed).
    await lecturerPages(player, TEXTS.caesarRight, TEXTS.caesarDoneButton);
    moveLecturer(player, "serverRoom");
}

/** Lovelace in room 110 at the start of task 5 (entering the room, or clicking her). */
async function explainServers(player) {
    updateState("server", (state) => {
        state.greetedServerRoom = true;
    });
    await page(player, TEXTS.lecturerName, TEXTS.serverRoom, TEXTS.close);
}

function talkToLecturer(player) {
    return inDialog(player, async () => {
        const layout = getLayout();
        if (!layout) return;
        const state = readState();
        if (await resumeRoomChange(player, state)) return;
        switch (state?.phase) {
            case undefined:
                await offerQuest(player);
                break;
            case "phishing":
                await askPhishing(player);
                break;
            case "oldPassword":
                await askOldPassword(player);
                break;
            case "newPassword":
                await askNewPassword(player);
                break;
            case "caesar":
                await askCaesar(player);
                break;
            case "server":
                await explainServers(player);
                break;
            case "firewall":
                await page(player, TEXTS.lecturerName, TEXTS.firewallSearch, TEXTS.close);
                break;
            case "done":
                if (!state.rewarded) finish(player);
                await afterQuest(player);
                break;
        }
    });
}

function talkToLucas(player) {
    return inDialog(player, async () => {
        const state = readState();
        if (!isRunning(state)) return;
        const hint = TEXTS.lucasHints[state.phase];
        if (hint) {
            updateState(state.phase, (s) => {
                s.hints[state.phase] = true;
            });
            await page(player, TEXTS.lucasName, hint, TEXTS.lucasHintButton);
            return;
        }
        await page(player, TEXTS.lucasName, TEXTS.lucasNoHint[state.phase] ?? TEXTS.lucasNoHint.office, TEXTS.close);
    });
}

// --------------------------------------------------
// MAIL, NOTE, MONITOR, SERVERS, LEVER
// --------------------------------------------------

function readMail(player) {
    const state = readState();
    if (!isRunning(state)) {
        chat(player, TEXTS.mailBefore);
        return;
    }
    if (!state.readMail) updateState(state.phase, (s) => (s.readMail = true));
    inDialog(player, () => page(player, TEXTS.mailTitle, TEXTS.mail, TEXTS.mailButton));
}

function readNote(player) {
    const state = readState();
    if (!isRunning(state)) {
        chat(player, TEXTS.noteBefore);
        return;
    }
    if (!state.readNote) updateState(state.phase, (s) => (s.readNote = true));
    inDialog(player, () => page(player, TEXTS.noteTitle, TEXTS.note, TEXTS.noteButton));
}

function readMonitor(player) {
    const state = readState();
    if (!state || !["server", "firewall", "done"].includes(state.phase)) {
        chat(player, TEXTS.networkBefore);
        return;
    }
    inDialog(player, () => page(player, TEXTS.networkTitle, TEXTS.network, TEXTS.close));
}

/**
 * Switches a server (both of its blocks) on or off, like server.js does on a click.
 * @returns {boolean} Whether the block was loaded.
 */
function setServer(layout, letter, on) {
    try {
        const block = getDimension(layout).getBlock(layout.servers[letter]);
        if (!block) return false;
        const part = block.permutation.getState("minecraft:multi_block_part");
        const other = part === 0 ? block.above() : block.below();
        for (const b of [block, other]) {
            // A custom state of the asset, unknown to the typings.
            if (b?.typeId === SERVER_BLOCKS[letter]) b.setPermutation(b.permutation.withState(/** @type {any} */ ("dhsn:powered"), on));
        }
        return true;
    } catch (error) {
        console.warn(`[net-threat] Could not switch server ${letter}: ${error}`);
        return false;
    }
}

function setLever(layout, on) {
    try {
        const block = getDimension(layout).getBlock(layout.lever);
        if (block?.typeId === "minecraft:lever") block.setPermutation(block.permutation.withState("open_bit", on));
    } catch (error) {
        console.warn(`[net-threat] Could not set the firewall lever: ${error}`);
    }
}

/** A click on a server while the quest runs (server.js does not switch it, the click is cancelled). */
function clickServer(player, letter) {
    const layout = getLayout();
    const state = readState();
    if (!layout || !isRunning(state)) return;
    if (state.phase !== "server") {
        chat(player, TEXTS.serverNotYet);
        return;
    }
    if (letter !== WRONG_SERVER) {
        addMistake("server");
        inDialog(player, () => page(player, TEXTS.lecturerName, TEXTS.serverWrong, TEXTS.tryAgain));
        return;
    }
    setServer(layout, letter, false);
    try {
        getDimension(layout).playSound("random.click", layout.servers[letter]);
    } catch {
        // Only decoration.
    }
    if (!advance("server", "firewall")) return;
    inDialog(player, () => lecturerPages(player, TEXTS.serverRight, TEXTS.close));
}

function onLever(player, layout, isPowered) {
    const state = readState();
    if (state?.phase !== "firewall" || !isPowered) return;
    if (!advance("firewall", "done")) return;
    inDialog(player, async () => {
        await lecturerPages(player, TEXTS.firewallFound, TEXTS.farewellButton);
        finish(player);
        // Back to room 103 after the farewell.
        moveLecturer(player, "home");
        applyLayout();
    });
}

/** @type {{ ects: number, newAcademicTitle: boolean, retake?: boolean } | undefined} Set by finish() and giveRetakeEcts(), shown by celebrate(). */
let pendingCelebration;

/**
 * The end on the screen, like the other quests: the ECTS label above the XP bar is sent again (the HUD misses its
 * update while a form is open), then the big title "Geschafft!" with the ECTS and a sound, then the label once more
 * (a big title can hide it). With a new academic title, ects.js shows that title itself and ours is left out. Runs
 * only when no dialog of this quest is open.
 * @param {import("@minecraft/server").Player} player
 */
function celebrate(player) {
    const pending = pendingCelebration;
    if (!pending) return;
    pendingCelebration = undefined;
    refreshEctsLabel(player, 2);
    system.runTimeout(() => {
        try {
            if (!pending.newAcademicTitle) {
                const title = pending.retake ? TEXTS.retakePassedTitle : TEXTS.rewardTitle;
                const subtitle = pending.retake ? TEXTS.retakePassedSubtitle(pending.ects) : TEXTS.rewardSubtitle(pending.ects);
                player.onScreenDisplay.setTitle(title, { subtitle, fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20 });
            }
            player.dimension.playSound("random.levelup", player.location);
        } catch {
            // The player left.
        }
        refreshEctsLabel(player, BIG_TITLE_TICKS + 5);
    }, REWARD_TITLE_DELAY);
}

/**
 * Gives the ECTS that passed retakes added (the grade now minus the ECTS given so far). "ectsGiven" is saved only after
 * the ECTS really went up, so a failed attempt is repeated by the next reconcile; never twice.
 * @param {import("@minecraft/server").Player} player
 */
function giveRetakeEcts(player) {
    const state = readState();
    if (state?.phase !== "done" || !state.rewarded || !player.isValid) return;
    const grade = gradeEcts(state);
    const missing = grade - state.ectsGiven;
    if (missing <= 0) return;
    const before = getEcts(player);
    try {
        addEcts(player, missing);
    } catch (error) {
        console.warn(`[net-threat] addEcts (retake) failed: ${error}`);
    }
    if (!(getEcts(player) > before || before >= MAX_ECTS)) {
        console.warn("[net-threat] The retake ECTS were not credited; trying again later.");
        return;
    }
    writeState({ ...state, ectsGiven: grade });
    pendingCelebration = { ects: missing, newAcademicTitle: getTitle(before) !== getTitle(getEcts(player)), retake: true };
    if (!playersInDialog.has(player.id)) celebrate(player);
}

/**
 * One retake question. Resolves to true (right), false (wrong) or undefined (closed without an answer).
 * @param {import("@minecraft/server").Player} player
 * @param {string} task
 */
async function askRetake(player, task) {
    const textOf = (response) => String(response?.formValues?.find((value) => typeof value === "string") ?? "");
    switch (task) {
        case "phishing": {
            const form = new ModalFormData().title(TEXTS.retakeTitle).label(`${TEXTS.mail}\n\n${TEXTS.phishingQuestion}`);
            for (const option of PHISHING_OPTIONS) form.toggle(option);
            form.submitButton(TEXTS.phishingSubmit);
            const response = await showForm(player, form);
            if (!response) return undefined;
            return checkPhishing((response.formValues ?? []).filter((value) => typeof value === "boolean")).right;
        }
        case "oldPassword": {
            const response = await showForm(player, new ModalFormData().title(TEXTS.retakeTitle).textField(TEXTS.retakeOldPassword, TEXTS.oldPasswordPlaceholder));
            if (!response) return undefined;
            return checkOldPassword(textOf(response)) === "right";
        }
        case "newPassword": {
            const form = new ActionFormData().title(TEXTS.retakeTitle).body(TEXTS.retakeNewPassword);
            for (const password of NEW_PASSWORDS) form.button(password);
            const response = await showForm(player, form);
            if (response?.selection === undefined) return undefined;
            return response.selection === NEW_PASSWORD_RIGHT;
        }
        case "caesar": {
            const response = await showForm(player, new ModalFormData().title(TEXTS.retakeTitle).textField(TEXTS.caesarLabel, TEXTS.caesarPlaceholder));
            if (!response) return undefined;
            return checkCaesar(textOf(response));
        }
        case "server": {
            const form = new ActionFormData().title(TEXTS.retakeTitle).body(`${TEXTS.network}\n\n${TEXTS.retakeServer}`);
            for (const letter of SERVERS) form.button(`Server ${letter}`);
            const response = await showForm(player, form);
            if (response?.selection === undefined) return undefined;
            return SERVERS[response.selection] === WRONG_SERVER;
        }
    }
    return undefined;
}

/**
 * Lovelace after the quest: offers a retake ("Nachprüfung") of every task that gave less than the full ECTS. A right
 * answer gives the missing ECTS (giveRetakeEcts); a wrong one can be tried again any time.
 * @param {import("@minecraft/server").Player} player
 */
async function afterQuest(player) {
    const state = readState();
    const open = state ? retakeTasks(state) : [];
    if (!state || open.length === 0) {
        await page(player, TEXTS.lecturerName, TEXTS.done, TEXTS.close);
        return;
    }
    const form = new ActionFormData().title(TEXTS.lecturerName).body(TEXTS.retakeOffer(open.length));
    for (const task of open) form.button(TEXTS.retakeButton(TEXTS.retakeNames[task], taskMaxEcts(task) - taskEcts(state, task)));
    form.button(TEXTS.retakeNo);
    const response = await showForm(player, form);
    const task = open[response?.selection ?? -1];
    if (!task) return;
    const right = await askRetake(player, task);
    if (right === undefined) return;
    const now = readState();
    if (now?.phase !== "done") return; // reset meanwhile
    if (!right) {
        await page(player, TEXTS.lecturerName, TEXTS.retakeWrong, TEXTS.close);
        return;
    }
    writeState({ ...now, retaken: { ...now.retaken, [task]: true } });
    giveRetakeEcts(player);
    await page(player, TEXTS.lecturerName, TEXTS.retakeRight, TEXTS.close);
}

/**
 * Gives the ECTS once. "rewarded" is saved only after the ECTS really went up (or were full already), so a reward
 * that failed stays pending and is given by the next reconcile.
 */
function finish(player) {
    const state = readState();
    if (state?.phase !== "done" || state.rewarded || !player.isValid) return;
    const ects = gradeEcts(state);
    const before = getEcts(player);
    try {
        addEcts(player, ects);
    } catch (error) {
        console.warn(`[net-threat] addEcts failed: ${error}`);
    }
    if (!(getEcts(player) > before || before >= MAX_ECTS)) {
        console.warn("[net-threat] The ECTS were not credited; trying again later.");
        return;
    }
    writeState({ ...state, rewarded: true, ectsGiven: ects, ectsScheme: ECTS_SCHEME });
    completedShownUntil = system.currentTick + COMPLETED_SHOWN;
    system.runTimeout(() => updateQuestlog(), COMPLETED_SHOWN + 1);
    updateQuestlog();
    try {
        chat(player, TEXTS.questFinished);
    } catch {
        // The player left meanwhile; the ECTS are given.
    }
    pendingCelebration = { ects, newAcademicTitle: getTitle(before) !== getTitle(getEcts(player)) };
    if (!playersInDialog.has(player.id)) celebrate(player);
    try {
        onQuestFinished(player);
    } catch (error) {
        console.warn(`[net-threat] onQuestFinished failed: ${error}`);
    }
}

// --------------------------------------------------
// LISTENERS
// --------------------------------------------------

// The listeners depend on the layout and on whether the quest runs (the servers are only blocked meanwhile), so
// they are registered again whenever one of them changes.
let stopListeners = [];

function applyLayout() {
    for (const stop of stopListeners) stop();
    stopListeners = [];

    const layout = getLayout();
    reconcile();
    if (!layout) return;

    const dimension = layout.dimension;
    const state = readState();
    stopListeners.push(
        onEnterTerritory({ ...greetingArea(layout), dimension }, ({ player }) => {
            if (readState()) return;
            system.runTimeout(() => {
                if (!readState() && player.isValid) talkToLecturer(player);
            }, GREETING_DELAY);
        }),
        onEnterTerritory({ ...layout.serverRoom, dimension }, ({ player }) => {
            const now = readState();
            if (now?.phase === "server" && !now.greetedServerRoom && now.lecturerAt === "serverRoom") inDialog(player, () => explainServers(player));
        }),
        onBlockInteract({ location: layout.mail, dimension, cancel: true }, ({ player }) => readMail(player)),
        onBlockInteract({ location: layout.note, dimension, cancel: true }, ({ player }) => readNote(player)),
        onBlockInteract({ location: layout.monitor, dimension, cancel: true }, ({ player }) => readMonitor(player)),
    );

    // While the quest runs, every click on server A–D is cancelled (server.js does not switch it); the quest decides.
    // Both blocks of a server count: the saved one and the one above or below of the same type.
    if (isRunning(state)) {
        for (const letter of SERVERS) {
            const at = layout.servers[letter];
            for (const dy of [-1, 0, 1]) {
                stopListeners.push(
                    onBlockInteract({ location: { x: at.x, y: at.y + dy, z: at.z }, blockType: SERVER_BLOCKS[letter], dimension, cancel: true }, ({ player }) => clickServer(player, letter)),
                );
            }
        }
        // Task 5 starts with all servers on and the firewall lever off (e.g. after someone played with them before).
        if (state.phase === "server") {
            for (const letter of SERVERS) setServer(layout, letter, true);
            setLever(layout, false);
        }
    }
}

world.afterEvents.leverAction.subscribe(({ block, player, isPowered }) => {
    const layout = getLayout();
    if (!layout || block.dimension.id !== getDimension(layout).id || !sameBlock(block.location, layout.lever)) return;
    onLever(player, layout, isPowered);
});

// Lovelace and Lucas are NPC entities; cancel their default NPC screen and show our dialogs instead.
world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (isSetupCompass(event.itemStack)) return; // the click belongs to the setup menu
    const target = event.target;
    if (target.hasTag(LECTURER_TAG)) {
        event.cancel = true;
        const player = event.player;
        system.run(() => talkToLecturer(player));
    } else if (target.hasTag(LUCAS_TAG)) {
        event.cancel = true;
        const player = event.player;
        system.run(() => talkToLucas(player));
    }
});

world.afterEvents.worldLoad.subscribe(() => applyLayout());
system.runInterval(() => reconcile(), RECONCILE_INTERVAL);

// --------------------------------------------------
// TOOLS FOR THE SETUP MENU
// --------------------------------------------------
// The quest has no commands of its own: resetting, the state, jumping to a task and skipping the requirement are
// buttons in the setup menu (quests/net-threat-setup.js). Decision of the user (30.11.2026).

/**
 * Throws away the progress (ECTS already given stay): server B on, lever off, Lovelace back to 103, Lucas gone.
 */
export function resetNetThreat() {
    const layout = getLayout();
    writeState(undefined);
    completedShownUntil = 0;
    pendingCelebration = undefined;
    if (layout) {
        setServer(layout, WRONG_SERVER, true);
        setLever(layout, false);
    }
    applyLayout();
}

/** The phases of the quest, in order, for "Zu einer Aufgabe springen". */
export const NET_THREAT_PHASES = PHASES;

/** @returns {string | undefined} The current phase, or undefined if the quest has not started. */
export function getNetThreatPhase() {
    return readState()?.phase;
}

/** @returns {string} The state of the quest as text, for the button "Quest-Stand anzeigen". */
export function describeNetThreatState() {
    const state = readState();
    const lines = [
        state
            ? `Gefahr aus dem Netz: ${state.phase}${state.phase === "done" ? (state.rewarded ? ", ECTS vergeben" : ", ECTS ausstehend") : ""}, Fehler: ${JSON.stringify(state.mistakes)}, Hinweise: ${Object.keys(state.hints).join(", ") || "keine"}, Mail gelesen: ${state.readMail ? "ja" : "nein"}, Zettel gelesen: ${state.readNote ? "ja" : "nein"}, ECTS: ${gradeEcts(state)} (vergeben: ${state.ectsGiven}), Nachprüfung bestanden: ${Object.keys(state.retaken).join(", ") || "keine"}, offen: ${retakeTasks(state).join(", ") || "keine"}`
            : "Gefahr aus dem Netz: nicht begonnen",
    ];
    const missing = getMissingNetThreatMapValues();
    lines.push(missing.length === 0 ? "Layout vollständig." : `Es fehlt: ${missing.join(", ")}`);
    lines.push(`Dozentin: ${findLecturers().length} NPC mit Tag. Voraussetzung Operation Erstsemester: ${requirementOverridden() ? "übersprungen (Test)" : "wird geprüft"}.`);
    return lines.join("\n");
}

/**
 * Jumps to a phase, for testing: mail and note count as read, Lovelace stands in the room of that phase.
 * @param {string} name One of NET_THREAT_PHASES.
 */
export function skipNetThreatTo(name) {
    const phase = /** @type {QuestState["phase"]} */ (name);
    if (!PHASES.includes(phase)) return;
    const before = readState();
    writeState({ mistakes: {}, hints: {}, ...before, phase, readMail: true, readNote: true, greetedServerRoom: false, lecturerAt: roomForPhase(phase), rewarded: phase === "done" ? before?.rewarded ?? false : undefined });
    applyLayout();
}

/** @returns {boolean} Whether "Operation Erstsemester" is skipped for this quest (testing). */
export function isNetThreatRequirementSkipped() {
    return requirementOverridden();
}

/**
 * Skips "Operation Erstsemester" for this quest (testing; the student ID is still needed) or checks it again.
 * Saved in the world; /scriptevent dhsn:map_cleanup deletes it, so the handed-out map keeps the check.
 * @param {boolean} skipped
 */
export function setNetThreatRequirementSkipped(skipped) {
    world.setDynamicProperty(REQUIREMENT_PROPERTY, skipped ? true : undefined);
}

/** Marks "Operation Erstsemester" as done for this quest (test setup). */
export function skipNetThreatRequirement() {
    setNetThreatRequirementSkipped(true);
}
