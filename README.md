## Table of Contents

- [Overview: Where Should Each Asset Be Saved?](#overview-where-should-each-asset-be-saved)
    - [Standard Blocks](#1-for-standard-blocks-format-bedrock-block)
    - [Entities & Animated Objects](#2-for-entities--animated-objects-format-bedrock-entity)
- [Scripts: Quest Events](#scripts-quest-events)
- [NPC Name Changes](#npc-name-changes)
- [Scripts: ECTS](#scripts-ects)
- [Scripts: Saved data](#scripts-saved-data)
- [Testing In-Game (Bedrock on Linux)](#testing-in-game-bedrock-on-linux)
- [Formatting JSON with Prettier](#formatting-json-with-prettier)

## Overview: Where Should Each Asset Be Saved?

[Official Minecraft Bedrock Creator Documentation](https://wiki.bedrock.dev/documentation/pack-structure)

For **each individual model**, depending on the format (Block or Entity), the following files are created in the repository:

### 1. For Standard Blocks (Format: `Bedrock Block`)

Every custom block requires **3 files**:

| File Type        | Storage Path                                        | Description             |
| :--------------- | :-------------------------------------------------- | :---------------------- |
| **Working File** | `.bbmodels/blocks/<model_name>.bbmodel`             | Blockbench project file |
| **3D Geometry**  | `resource_pack/models/blocks/<model_name>.geo.json` | Exported 3D model       |
| **Texture**      | `resource_pack/textures/blocks/<model_name>.png`    | Texture image file      |

The Block Wizard Plugin handles most of this automatically.  
In the Wizard, under "Export", simply select "Integrate into Package" and under "Select packs manually", choose the `resource_pack` folder from the repository.  
The Wizard will then automatically save everything in the correct location except for one file: `resource_pack/blocks/<Model_Name>.block.json`. This file must be manually moved into the `behavior_pack/blocks/` directory.

If you want to create a Multiblock-Item with Dimensions bigger than 16x16x16 you can look at [this example](/docs/Multiblock_Example.md).

---

### 2. For Entities & Animated Objects (Format: `Bedrock Entity`)

Creating entities requires linking the 3D model, textures, animations, and gameplay logic together through specific JSON configuration files.

#### Step-by-Step Creation Guide

1. **Create the Project in Blockbench:**
    - Open **Blockbench** and select **Bedrock Entity** as the format.
    - Design your 3D model, paint its texture, and create animations (e.g., rotation/looping).

2. **Save the Exported Files:**
    - **Working File:** Save `.bbmodel` to `.bbmodels/entity/<entity_name>.bbmodel`
    - **3D Geometry:** Export via `File -> Export -> Export Bedrock Geometry` to `resource_pack/models/entity/<entity_name>.geo.json`
    - **Texture:** Right-click texture -> **Save As** to `resource_pack/textures/entity/<entity_name>.png`
    - **Animation:** Export via `File -> Export -> Export Animations` to `resource_pack/animations/<entity_name>.animation.json`

3. **Set Up the Configuration JSONs:**
    - **Behavior Logic:** Create `behavior_pack/entities/<entity_name>.json`
    - **Client Entity Definition:** Create `resource_pack/entity/<entity_name>.entity.json`
    - **Render Controller:** Create `resource_pack/render_controllers/<entity_name>.render_controllers.json`

**Note**: Blockbench often stops at the point of exporting the to-be-created entity files into an existing folder. A quick and dirty fix of this would be to
**"export as MC-Addon"**:

- Save the Addon-File to any location you like
- unzip it
- unzipped folder contains all the important files:
- move the following files to the repository folder equivalent to the MC-Addon-Folder: `x.behaviour.json`, `x.entity.json`, `x.geo.json`, `x.png`, `x.animation.json`
- integrate the Translation of `en_US.lang` into the existing one
- integrate the sounds of `sounds.json` into the existing one
- Change the Identifier from `myname` to `dhsn`
- open the Geometry - change geometry identifier from NPC to the specific geometry

To open the files in Blockbench, search for the Geometry (located in `resource_pack/models/entity/xxx.geo.json`) - open it with Blockbench. First thing to do is _Save Project as_ and save the project as `.bbmodel_` file in the correct location (`dhsn-minecraft-assets/.bbmodels/entity/`). Make sure the texture is saved in the correct folder and everything looks as usual - then you can start working.

---

#### Configuration Templates

##### A. Behavior Definition Template

**Location:** `behavior_pack/entities/<entity_name>.json`  
_Defines entity identifier, hitboxes, and game mechanics._

```json
{
  "format_version": "1.20.80",
  "minecraft:entity": {
    "description": {
      "identifier": "dhsn:<entity_name>",
      "is_spawnable": true,
      "is_summonable": true,
      "is_experimental": false
    },
    "components": {
      "minecraft:physics": {
        "has_gravity": false,
		"has_collision": true
      },
	  "minecraft:knockback_resistance": {
			  "value": 1.0
	  },
      "minecraft:collision_box": {
        "width": 1.0,
        "height": 1.0
      },
	  "minecraft:health" {
		"value": 1,
		"max": 1
	  },
	  "minecraft:damage_sensor": {
		"triggers": {
          "cause": "all",
          "deals_damage": true
        }
	  }
    }
  }
}
```

#### B. Client Entity Definition Template

Location: resource_pack/entity/<entity_name>.entity.json
Links geometry, textures, animations, and render controllers together.

```json
{
    "format_version": "1.20.80",
    "minecraft:client_entity": {
        "description": {
            "identifier": "dhsn:<entity_name>",
            "materials": {
                "default": "entity_alphatest"
            },
            "textures": {
                "default": "textures/entity/<entity_name>"
            },
            "geometry": {
                "default": "geometry.<entity_name>"
            },
            "animations": {
                "spin": "animation.<entity_name>.spin"
            },
            "scripts": {
                "animate": ["spin"]
            },
            "render_controllers": ["controller.render.<entity_name>"]
        }
    }
}
```

#### C. Render Controller Template

Location: resource_pack/render_controllers/<entity_name>.render_controllers.json
Tells Minecraft how to render materials, textures, and geometry.

```json
{
    "format_version": "1.20.80",
    "render_controllers": {
        "controller.render.<entity_name>": {
            "geometry": "Geometry.default",
            "materials": [{ "*": "Material.default" }],
            "textures": ["Texture.default"]
        }
    }
}
```

---

### Example Paths for the `pilz` Model

```text
.
├── .bbmodels/
│   └── blocks/
│       └── pilz.bbmodel
└── resource_pack/
    ├── models/
    │   └── blocks/
    │       └── pilz.geo.json
    └── textures/
        └── blocks/
            └── pilz.png
```

## Scripts: Quest Events

Reusable building blocks for detecting what players do in quests (picking up items, items in hoppers and shelves, placing blocks, entering areas) live in `behavior_pack/scripts/events/`. See the German documentation in [docs/Events.md](docs/Events.md); the in-game test course is described in [docs/events/test.md](docs/events/test.md). The first quest built on them is the library quest, see [docs/quests/library-quest.md](docs/quests/library-quest.md). Map teams set up quests in the game with the compass "Quest-Setup" (`/scriptevent dhsn:library_setup`, `/scriptevent dhsn:awakening_setup`, `/scriptevent dhsn:housing_setup`, `/scriptevent dhsn:switching_algebra_setup`, `/scriptevent dhsn:net_threat_setup`, `/scriptevent dhsn:heat_help_setup`, `/scriptevent dhsn:finale_setup`), see [docs/setup-menu.md](docs/setup-menu.md) and [docs/quests/library-quest-map-guide.md](docs/quests/library-quest-map-guide.md) (German).

The quest "Schaltalgebra" (redstone puzzle room) is described in [docs/quests/schaltalgebra-quest.md](docs/quests/schaltalgebra-quest.md), the quest "Auf Wohnungssuche" (apartment offers in seminar room 209) in [docs/quests/housing-quest.md](docs/quests/housing-quest.md), the quest "Gefahr aus dem Netz" (IT security in rooms 103, 108 and 110) in [docs/quests/net-threat-quest.md](docs/quests/net-threat-quest.md), the quest "Hitze-Hilfe" (find and seal 5 heat leaks with a thermometer and a toolbox) in [docs/quests/heat-help-quest.md](docs/quests/heat-help-quest.md), the final quest "Das große Finale" (graduation ceremony with fireworks and the ghast Nimbus) in [docs/quests/finale-quest.md](docs/quests/finale-quest.md) (wiring it into the map in short: [docs/quests/finale-quest-wiring.md](docs/quests/finale-quest-wiring.md), German).

"Operation Erstsemester" uses `/scriptevent dhsn:operation_freshman_setup` to configure Frau Humboldt in rooms 113/114, Lucas placements and entrance zones. It starts when Awakening's portal delivers the player to campus. Lucas approaches at one of the configured entrances. After Awakening is complete, the quest resumes automatically on rejoin. See [docs/quests/operation-freshman-map-guide.md](docs/quests/operation-freshman-map-guide.md) (German).

## NPC Name Changes

The NPC rename history and corresponding entity identifier changes are documented in [docs/npc-name-changes.md](docs/npc-name-changes.md).

## Scripts: ECTS

Students collect ECTS (at most 180) as experience levels: 1 ECTS = 1 level, stored in the world and kept in sync with the level. Quests give them with `addEcts(player, amount)` from `behavior_pack/scripts/ects.js`; command blocks can use `/scriptevent dhsn:ects_add <n>`. The title (Ersti, Fortgeschritten, bald fertig!, Abschluss) is shown in a label above the XP bar (`resource_pack/ui/hud_screen.json`). See the German documentation in [docs/Ects.md](docs/Ects.md).

The toolbox (`dhsn:toolbox`) repairs cracks (`dhsn:cracks`): the first right-click seals a crack (no more steam), the second removes it. The quest "Hitze-Hilfe" restricts it to its 5 leaks while the quest runs, see [docs/toolbox.md](docs/toolbox.md) (German).

## Scripts: Saved data

Everything the add-on remembers is stored in the world (world dynamic properties, prefix `dhsn:`), once per world because the game is single player. `/scriptevent dhsn:progress` lists it; `/scriptevent dhsn:map_cleanup confirm` deletes all progress and test data before the map is handed out and keeps only the map setup (`*_map_layout` and values registered with `keepOnCleanup`). See the German documentation in [docs/Speicherung.md](docs/Speicherung.md).

The only value stored on the player is which setup menu their compass opened last (`dhsn:setup_menu_last`), so several builders can set up quests at the same time.

---

## Testing In-Game (Bedrock on Linux)

**Only works if you have installed Minecraft via https://github.com/Wyze3306/BedrockOnLinux as .deb**

### Linux Setup

1. Define target path in BedrockOnLinux

```shell
TARGET="/home/username/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock/Users/Shared/games/com.mojang"
```

2. Navigate to the repository directory

```shell
cd ./dhsn-minecraft-assets
```

3. Create symbolic links (symlinks)

```shell
ln -s "$(pwd)/behavior_pack" "$TARGET/development_behavior_packs/dhsn_bp"
ln -s "$(pwd)/resource_pack" "$TARGET/development_resource_packs/dhsn_rp"

echo "✅ Folders successfully linked!"
```

Now everything will be recognized by Minecraft instantly!

### Minecraft Configuration

1. In the world you want to test in, enable all Experimental Features.

2. Activate the DHSN Resource Pack.

3. Activate the DHSN Behavior Pack.

4. All done!

## Formatting JSON with Prettier

Prettier is configured for this repository in `.prettierrc.json`. To use it in
VS Code:

1. Install the **Prettier - Code formatter** extension (`esbenp.prettier-vscode`).
2. Open a JSON file in the repository. If VS Code asks which formatter to use,
   choose **Prettier - Code formatter**. Otherwise, open the Command Palette
   (`Ctrl+Shift+P` / `Cmd+Shift+P`), run **Format Document With...**, then select
   **Prettier - Code formatter** and **Set as Default Formatter**.
3. To format a file, run **Format Document** from the Command Palette. You can
   also enable **Editor: Format On Save** in VS Code Settings (**under Text Editor --> Formatting**)
   to format it each time you save.

Prettier reads the repository config automatically. It uses four-space
indentation, omits semicolons, uses single quotes where applicable, and adds
trailing commas where supported. Use it for JSON files, such as files in
`behavior_pack/` and `resource_pack/`; it does not format Blockbench `.bbmodel`
files.
