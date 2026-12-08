# Werkzeugkoffer: Risse reparieren

Datei: [toolbox.js](../behavior_pack/scripts/toolbox.js) · Ticket: `project#189` „Functionality for Toolbox Item“ · Assets: Werkzeugkoffer `dhsn:toolbox` (#126), Riss `dhsn:cracks` (#131, mit Dampf aus [cracks.js](../behavior_pack/scripts/cracks.js))

Mit dem **Werkzeugkoffer in der Hand** repariert ein Rechtsklick einen Riss in zwei Schritten:

| Klick | Wirkung |
| --- | --- |
| 1. Rechtsklick | Der Riss ist **abgedichtet**: Er dampft und zischt nicht mehr. Ambossgeräusch. Der Block bleibt stehen. |
| 2. Rechtsklick | Der Riss ist **repariert**: Der Block verschwindet. Ambossgeräusch und grüne Funken. |

- **Ohne Werkzeugkoffer** (leere Hand, anderes Item, Koffer nicht im ausgewählten Slot) passiert nichts.
- Der Koffer wird **nicht verbraucht**.
- Funktioniert in allen Dimensionen.
- Wird ein abgedichteter Riss anders abgebaut, vergisst das Skript ihn.

## Speicherung

| Schlüssel | Inhalt | Bei `dhsn:map_cleanup` |
| --- | --- | --- |
| `dhsn:silenced_cracks` | abgedichtete Risse, die noch stehen, als Liste `"Dimension\|x\|y\|z"` | gelöscht: die Risse dampfen danach wieder |

Abgedichtete Risse bleiben also auch nach `/reload` und einem Neustart der Welt still. Ein kaputter gespeicherter Wert gilt als leer (Warnung im Content-Log).

## Für Quests

Eine Quest kann bestimmen, welche Risse repariert werden dürfen, und auf jeden Schritt reagieren. **„Hitze-Hilfe“ (`project#202`) setzt diese Regel:** Der Koffer wirkt nur, solange die Quest läuft, und nur an ihren fünf Lecks; außerhalb der Quest repariert er keinen Riss. Die Quest zählt beim 2. Klick ([heat-help-quest.md](quests/heat-help-quest.md#toolbox)).

```js
import { onCrackRepair, setCrackRepairPolicy, unsilenceCrack } from "../toolbox.js";

// Nur erlauben, solange die Quest läuft und der Riss eines ihrer Lecks ist.
setCrackRepairPolicy(({ player, block, step }) => questRuns() && isQuestLeak(block));

// Fortschritt und Texte: step ist "silenced" (1. Klick) oder "removed" (2. Klick).
onCrackRepair(({ player, dimensionId, location, step }) => {
    if (step === "removed") addProgress(player, location);
});

// Beim Zurücksetzen einer Quest: Riss wieder dampfen lassen (setzt keinen Block).
unsilenceCrack("minecraft:overworld", { x: 10, y: 64, z: 5 });
```

| Funktion | Bedeutung |
| --- | --- |
| `setCrackRepairPolicy(fn)` | `fn({ player, block, step })` gibt `true` zurück, wenn der Klick erlaubt ist. Ohne Regel (`undefined`) darf jeder Riss repariert werden. Es gibt nur eine Regel zur Zeit. |
| `onCrackRepair(callback)` | wird nach jedem Schritt mit `{ player, dimensionId, location, step }` aufgerufen; gibt eine Funktion zum Abmelden zurück. |
| `isCrackSilenced(block)` | `true`, wenn der Riss abgedichtet ist (nutzt `cracks.js`). |
| `unsilenceCrack(dimensionId, location)` | Riss wieder dampfen lassen. |

Ohne Regel würde der Koffer **jeden** Riss in der Welt reparieren. Weil „Hitze-Hilfe“ die Regel beim Laden setzt, gilt im Spiel immer die Regel der Quest.

## Änderung an fremdem Code

`cracks.js` (Linda) prüft in `onTick` vorher zwei Dinge, sonst ist die Datei unverändert:

1. `isCrackSilenced(block)`: Ein abgedichteter Riss erzeugt keinen Dampf und kein Zischen mehr.
2. `isColdCrack(block)` aus [crack-style.js](../behavior_pack/scripts/crack-style.js): Bei einem **kalten** Riss kommt kalte Luft herein. Er zeigt **Schneeflocken** (`minecraft:snowflake_particle`) und ein leiseres, tieferes Zischen statt Dampf. Welche Risse kalt sind, bestimmt eine Quest mit `setColdCrackCheck(fn)`; bei „Hitze-Hilfe“ sind es Eingang und Dach. Ohne Quest dampft jeder Riss wie bisher.

## Testen

Im Spiel gilt die Regel von „Hitze-Hilfe“: Getestet wird der Koffer mit der Quest, siehe [heat-help-quest.md](quests/heat-help-quest.md#testing). Die Schritte unten gelten für einen Riss, der ein Leck der laufenden Quest ist.

1. Einen Riss setzen (`dhsn:cracks`), er dampft und zischt.
2. `/give @s dhsn:toolbox`, Koffer in die Hand nehmen.
3. Rechtsklick auf den Riss: Ambossgeräusch, kein Dampf mehr, der Riss bleibt.
4. Welt verlassen und neu betreten: Der Riss dampft weiterhin nicht.
5. Noch ein Rechtsklick: Der Riss verschwindet, grüne Funken.
6. Rechtsklick ohne Koffer oder mit einem anderen Item: nichts.
