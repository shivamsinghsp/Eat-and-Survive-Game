# Database & Save Design

> **The initial release uses browser LocalStorage. It needs no backend database.** An optional `CloudSave` adapter mirrors the same JSON document to the CrazyGames SDK data module when the game runs on CrazyGames. LocalStorage stays the primary copy.

## 1. Storage
| Item | Value |
|---|---|
| Key | `monster-evolution-save` |
| Format | JSON, a single document |
| Backup key | `monster-evolution-save-corrupt-backup`, holding the raw text of an unreadable save |
| Fallback | In-memory map when localStorage throws (private mode, quota, disabled) |
| Cloud | `SDK.data.setItem(key, json)`, throttled to one write per 30 s; on load, the newer `updatedAt` wins |

## 2. Schema (version 2)
```jsonc
{
  "version": 2,
  "createdAt": 1765790000000,
  "updatedAt": 1765790500000,
  "profile": {
    "highScore": 0, "bestLevel": 1, "totalEaten": 0, "totalKills": 0,
    "predatorsKilled": 0, "elitesKilled": 0, "abilitiesUsed": 0,
    "evolutions": 0, "highestStage": 0, "totalPlayTime": 0,
    "runs": 0, "deaths": 0, "bossesDefeated": ["forest_guardian"]
  },
  "progression": {
    "unlockedWorlds": ["forest", "desert"],
    "unlockedForms": ["sprout", "emberclaw"],
    "discovered": ["tiny_bug", "forest_beetle"],
    "eaten": { "tiny_bug": 12 }
  },
  "run": {                       // null when there is no run to continue
    "worldId": "desert", "level": 9, "xp": 2500, "formId": "emberclaw",
    "evolutionHistory": [ { "from": "sprout", "to": "emberclaw", "level": 5, "time": 170 } ],
    "time": 640
  },
  "lastEvolutionHistory": [ ... ],
  "achievements": { "first_bite": 1765790100000 },
  "missions": { "f1": { "progress": 5, "completed": true } },
  "settings": { "musicVolume": 0.6, "sfxVolume": 0.8, "quality": "auto",
                "sensitivity": 1.0, "language": "en", "showFps": false, "muted": false }
}
```

### Entity notes
* **Player data:** only `level`, `xp`, `formId` and `evolutionHistory` are stored. HP, attack, size and other stats are **re-derived** from the form and level data on load. They are never trusted from storage.
* **Creature data:** only discovery and eat counts per species id are stored. Creature definitions always come from code.
* **Evolution history:** an ordered chain starting at `sprout`. Every link must be a legal tree edge at a reachable level.
* **Progression:** world, form and creature ids are validated against the data tables. Unknown ids are dropped. `forest` and `sprout` are always present.

## 3. Validation (`schema.sanitizeSave`)
* Numbers are clamped to sane ranges: `highScore` 0–1e9, `bestLevel` 1–20, volumes 0–1, sensitivity 0.5–2.
* Enumerations are whitelisted: quality, language.
* Achievement and mission ids are checked against the data, and mission progress is capped at the mission's count.
* **Run validation** (`validateRun`):
  * the world must exist and be unlocked;
  * the level must be 1–20;
  * `xp` must lie inside that level's XP band;
  * the history must be a legal chain;
  * if `formId` is present, it must equal the end of the chain.
  
  A run that fails any check is **discarded**; the rest of the save stays.

## 4. Versioning & migration
* `SAVE_VERSION = 2` (`utils/Constants.js`).
* `MIGRATIONS[n]` upgrades version n to n+1. A save without a version is treated as v1.
* v1 was the pre-release prototype format: `{ level, xp, form, worlds, highScore, music:0–100, sfx:0–100, evolutions:[...] }`. It is converted into the v2 structure, then sanitised.
* Unknown future or unsupported versions with no migration path are treated as corrupted, and the backup is kept.
* To add version 3: bump `SAVE_VERSION`, add `MIGRATIONS[2]`, extend `createDefaultSave` and `sanitizeSave`, and add a test case.

## 5. When saves happen
| Event | Save |
|---|---|
| Run start | immediate |
| Level up | debounced (800 ms) run checkpoint |
| Evolution applied | immediate checkpoint |
| Boss defeated / world unlocked | immediate |
| Mission completed / achievement unlocked | debounced |
| Creature discovered | debounced (3 s) |
| Death / victory | immediate (run cleared) |
| Pause / tab hidden / pagehide | flush pending |
| Settings changed | debounced (500 ms), immediate on closing Settings |

Nothing writes every frame.

## 6. Corruption recovery
1. Unparseable JSON: back up the raw text, reset to defaults, and write a fresh save. Load status is `corrupted`.
2. Parseable but invalid: sanitise field by field and keep everything that is valid. Load status is `loaded` or `migrated`.
3. A missing migration path: treated as corrupted.

## 7. Reset
Settings → Reset progress → confirmation dialog. The reset restores a default save, keeps the audio and graphics settings, and saves immediately (pushing to the cloud as well).
