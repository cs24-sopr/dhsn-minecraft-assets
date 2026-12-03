# NPC Name Changes

This table records the NPC renames from issue [cs24-sopr/project#231](https://github.com/cs24-sopr/project/issues/231), including the asset identifier changes where the NPC has an entity asset in this repository.

| Previous name                   | New name                     | Previous entity ID                                         | Current entity ID        |
| ------------------------------- | ---------------------------- | ---------------------------------------------------------- | ------------------------ |
| Frau Sommer                     | Frau Humboldt                | `dhsn:studienorganisation`                                 | `dhsn:frau_humboldt`     |
| Herr Prof. Dr. Albert Brenner   | Herr Prof. Dr. Alan Turing   | `dhsn:prof_dr_brenner`                                     | `dhsn:alan_turing`       |
| Herr Adrian Breun               | Herr Carl Gauß               | `myname:adrian_breun`                                      | `dhsn:carl_gauss`        |
| Hausmeister Herr Manfred Köhler | Hausmeister Herr MacGyver    | —                                                          | —                        |
| Frau Prof. Dr. Martina Thönert  | Frau Prof. Dr. Zaha Hadid    | `dhsn:martina_thoenert`                                    | `dhsn:zaha_hadid`        |
| Frau Prof. Dr. Miriam Dewehn    | Frau Prof. Dr. Ada Lovelace  | `dhsn:tanaka_yasuko` (formerly displayed as Tanaka Yasuko) | `dhsn:ada_lovelace`      |
| Frau Sabine Graser              | Frau Luca Pacioli            | `dhsn:sabine_graser`                                       | `dhsn:luca_pacioli`      |
| Frau Prof. Tieserg              | Frau Prof. Elisabeth Selbert | `dhsn:professor_tieserg`                                   | `dhsn:elisabeth_selbert` |

The MacGyver rename has no matching NPC entity asset or reference in this repository.

## Existing worlds

Entity identifiers are part of the add-on's asset API. Worlds containing NPCs spawned under the previous IDs may need those NPCs replaced or respawned to use the renamed assets.

The operation-freshman dialogue progress property remains `dhsn:operation_freshman_mrs_humboldt_dialog` intentionally, so existing saved dialogue progress is not lost.
