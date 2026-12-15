# UI / UX Specification

## 1. Design system
| Token | Value | Use |
|---|---|---|
| `--bg` | `#1a1033` | Page background, loading screen |
| `--panel` | `rgba(24,16,52,.86)` with 8 px backdrop blur | Panels, HUD cards |
| `--primary` | `#3fd6b0` (Sprout teal) | Primary buttons, positive accents |
| `--gold` | `#ffd54f` | Score, missions, level badge |
| `--danger` | `#ff4d6d` | Damage, death, destructive actions |
| `--xp` | `#59c7ff` → `#b388ff` | XP bar gradient |
| `--hp` | `#4be07a` | Health bar (pulses red below 30%) |
| `--evo` | `#c77dff` | Evolution cues |
| Element colours | fire `#ff6b2d` · nature `#5cd65c` · shadow `#9b5cff` · neutral `#3fd6b0` | Evolution cards, HUD accent |
| Radius | 18 px panels, 14 px buttons, 999 px pills | |
| Shadow | `0 10px 30px rgba(0,0,0,.35)` | Elevation |

**Typography:**
* **Baloo 2** (700/800): display text, headings, buttons and numbers.
* **Nunito** (600/800): body text.

Both are self-hosted from `@fontsource`, Latin subsets only (OFL licence).

**Spacing:** 4 / 8 / 10 / 12 / 16 / 22 px scale; screen padding of 4–5% of the viewport.

**Buttons:**
* **Primary:** teal gradient with a 5 px "3D" bottom shadow.
* **Secondary:** violet.
* **Ghost:** translucent.
* **Danger:** red.
* **Reward:** gold.

Every button lifts 2 px on hover, presses down on click, shows a 3 px gold focus ring on keyboard focus, and plays a click sound. No button is decorative: every button has a handler.

## 2. Screens
| Screen | Contents | Reached from |
|---|---|---|
| Loading | HTML/CSS hopping Sprout, progress bar, stage label | Boot |
| Main menu | Animated wobbling logo; tagline; Continue (shows world and level); Play / New run → World Select; Collection; How to Play; Settings; Sound toggle; best score. Live 3D backdrop: an orbiting camera over the Green Forest, with Sprout, Emberclaw, Thornback and Shadowfang idling and occasionally chomping or spinning | Boot, Main Menu buttons |
| World Select | 4 cards (sky/ground art, difficulty pill, description, start level, boss); locked cards greyed with the unlock condition | Main menu |
| HUD | See §3 | Gameplay |
| Evolution | Current form chip; title (or 👑 Apex); 2–3 choice cards with 3D-rendered artwork, element, description, 4 stat bars comparing current and new (with deltas), active ability with cooldown, passive; **Later** + **Evolve** (disabled until a card is selected) → confirmation dialog | E key, Evolve button, later-world start |
| Pause | World, form and level; Resume; Restart (with confirmation); Settings; Main Menu | Esc / P, pause button, tab hidden |
| Death / Victory | Title, form portrait, new-high-score flag, score, final level, creatures eaten, survival time, highest evolution, XP gained; optional 🎬 Revive (rewarded ad, once per run); Restart; Main Menu | Player death, final boss defeated |
| Collection | Tabs: Creatures (by world: 3D portrait or silhouette when undiscovered, category, description, stats, eat count), Evolutions (by stage, locked "???"), Achievements (icon, lock state, progress count) | Main menu |
| Settings | Music volume, SFX volume, graphics quality (Auto/Low/Medium/High), control sensitivity, language (English/Español/Français), Show FPS, Reset progress (danger, with confirmation) | Main menu, pause |
| How to Play | 6 illustrated rules + key bindings | Main menu |
| Confirm dialog | Message, Cancel / Confirm. Enter confirms, Esc cancels | Evolution, restart, reset |
| Toasts / banners | Level-up banner, evolution banner, boss banners, mission/achievement/hazard toasts (max 5 stacked) | Events |

## 3. HUD layout
```
┌──────────────────────────────────────────────────────────────┐
│ [portrait|Lv] Name          ┌─Boss name──────┐   [FPS][❚❚]   │
│  HP ███████░░  XP ████░░     └ boss bar ─────┘   ┌Mission───┐ │
│  (5)(12)(20)                                     │ title 3/5│ │
│                                                  └──────────┘ │
│                     (play area kept clear)                    │
│                                                               │
│ ┌minimap┐                                 [🧬 Evolve]          │
│ └───────┘                                  (💨)  (🔥 SPACE)    │
└──────────────────────────────────────────────────────────────┘
```

**World-space cues:**
* a rotating teal ring under the player;
* a green ring under edible creatures and a red ring under dangerous ones;
* gold territory rings for elites;
* a red rune circle for the boss arena;
* red telegraph decals for boss attacks;
* a purple portal.

## 4. Responsive design
* **≤ 900 px wide:**
  * the menu stacks vertically;
  * World Select becomes a full-screen single column;
  * HUD cards narrow.
* **≤ 600 px wide or ≤ 500 px tall:**
  * smaller portrait and bars;
  * the mission description is hidden;
  * the boss bar moves below the identity card;
  * evolution cards shrink their art and hide their descriptions.
* **Portrait aspect (< 0.8):** the camera FOV widens from 50° to 62°.
* **Safe areas:** `env(safe-area-inset-*)` is respected for notched phones.

## 5. Mobile interaction
* Touch is detected via `ontouchstart`, `maxTouchPoints` or `(pointer: coarse)`. `#ui.touch-on` enables the touch layout.
* **Floating joystick:** touch anywhere on the left half (below the top 25%). The base appears under the thumb; the knob is clamped to 55 px / sensitivity; dead zone 12%.
* **Buttons:**
  * ability button 92 px and dash button 70 px, bottom-right, both triggered on `pointerdown`;
  * the Evolve button sits above them;
  * the pause button is top-right.
* **Minimap:** moves top-right at 110 px; hidden in short landscape.
* **Gestures:** page scroll, zoom and the context menu are prevented during play.

## 6. Accessibility
* All actions are buttons, and keyboard focus is visible.
* Keyboard shortcuts:
  * Esc closes modals and pauses;
  * Enter confirms dialogs;
  * E evolves;
  * F3 toggles FPS.
* Colour cues (green and red rings) are backed by shape and context: danger creatures are visibly larger, and toasts explain "too big to eat".
* The `prefers-reduced-motion` media query disables UI animations.
* Text has a minimum size of 11 px; high-contrast white text with shadows sits over the 3D scene.
* Language options: EN, ES, FR, covering all UI strings. `data.test` checks that every translation has every key.
* Audio has independent music and SFX sliders plus a mute toggle.
