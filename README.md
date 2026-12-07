# DendryNexus-Ten

Standalone fork of [DendryNexus](https://github.com/aucchen/dendrynexus), originally developed for Route to Itaca. See LICENSE and CREDITS.

## What `-ten` adds on top of DendryNexus

- **Conditional scene images** work with `face-image`, `card-image`, `choice-image`,
  `set-bg`, and `set-sprites` in Classic and Desk. Write clauses in priority order.
  The first true condition selects the value. A final unconditional value is optional.
  If nothing matches, the property behaves as omitted. A choice can therefore
  inherit its destination's image when its own conditions do not match.

  ```dry
  face-image: img/erc/martarovira.jpg if {! return Q.erc_leader === "Marta Rovira"; !}; img/erc/junqueras.jpg
  set-sprites: topLeft: img/erc/junqueras.jpg, bottomRight: img/erc/martarovira.jpg if meeting; none
  ```

  Each conditional sprite branch supplies the whole layout. Plain sprite lists
  update individual positions. Use `none` to clear the layout. The chosen face
  image stays with its displayed page across continuations, save/load and locale
  refresh. Drawn cards keep the art selected at draw time.

- **`choice-image` optional scene/choice attribute**: an image URL passed through as
  `choiceImage` in choice display records (a choice override takes precedence over
  its destination scene). Classic reuses `.card` and `.card-img` for illustrated
  choices, with the title and subtitle alongside. Rows use one column unless there
  is room for two. Text-only choices follow in the ordinary `.choices` list.
  Hiding portraits returns all choices to that ordinary list. This is independent of
  `card-image` and `face-image`. Desk displays the portrait alongside the choice title.
- **`role` scene attribute**: a case-insensitive, compiler-validated enum naming which UI surface a scene
  renders on: `desk`, `deck`, `card`, `pinned-action`, `newspaper`, `event`, `info-tab`,
  `pause-item`, `main-menu-item`, `library-item`, `ending`, `default`. Additive and
  presentation-only (tags still drive deck draw-pools). `default`/inheritance is resolved
  by the UI adapter at runtime. Authored role values compile to lowercase
  (for example, `Card-GOV` becomes `card-gov`).
- **`info` manifest → `game.json`**: the compiler emits a whitelisted `info` block
  (`title`, `author`, `ifid`, `version`, `languages`) so the runtime can read game-level metadata.
  `languages: en ca` in `info.dry` declares the locale set. Browser persistence uses
  `dnt:<ifid>` without a separate `storage-id`. (Also fixes a Windows-only bug
  where `info.dry` was silently skipped by a forward-slash-only path check.)
- **Runtime i18n overlay**: `engine.setLocale(locale, catalog)` installs a translation
  catalog keyed by English templates, with named inserts, nested recipes and
  select/plural entries. Engine-owned presentation recipes capture context while
  qualities and saved fallback prose remain English. Locale refresh redraws
  existing output without replaying actions or consuming randomness. See
  [LOCALIZATION.md](LOCALIZATION.md) for the authoring and catalog contract.
- **`on-display`-on-load fix**: `onDisplay` now re-fires when a saved state is loaded,
  before choices are recompiled, matching normal scene entry.
- **`engine.describeScene(id)`**: reads a scene without entering it and returns
  `{ id, title, content, choices }`. `title` is an HTML line. `content` uses the format
  `ui.displayContent` receives (display paragraphs; turn them into HTML with
  `contentToHTML.convert`). `choices` is the compiled choice list, with availability
  and unavailable subtitles; localize it with `engine.renderChoices(choices)`.
  It has no side effects. It does not run on-arrival or on-display, count a visit, change the scene or
  `choiceCache`, call the UI, or consume randomness.
- **`engine.runInPlace(id, { followSingleChoice, maxSteps })`**: runs scene `id` as if
  the player had gone there from the current page, but the UI does not see the
  navigation. It returns `{ completed, sceneId, content }`.
  - On-arrival actions and `go-to` chains run as normal for every scene the run passes
    through. The page it starts from becomes the return point, as with an `is-special`
    scene.
  - With `followSingleChoice`, a scene that offers exactly one choosable choice is
    followed automatically, up to `maxSteps` (default 20). Hand scenes are never followed.
  - The run is `completed` when it comes back to the starting page, through
    `backSpecialScene`. That page is then restored with its choices recompiled, and the UI
    receives only that restore. `content` holds everything displayed before it, in order,
    in the `displayContent` format.
  - If the run stops on a real decision, it is not completed. The UI then receives every
    captured call in order, exactly as if the player had navigated there.
  - It throws if called while a special scene is already open, before the game begins, or
    with an unknown scene id. If an error is thrown mid-run, the UI is reconnected and the
    error rethrown. State changes made before the error are not rolled back.
  - Entering `id` directly skips the on-arrival of any parent page the player would
    normally have visited first.

  Both methods only add to the engine: nothing existing changes behaviour when they are
  not called. Tests are in `test/test_engine_inplace.js`.

- **Special-scene return point fix**: the page an `is-special` scene (or `runInPlace`)
  interrupts is kept, not left. Its `on-departure` runs only when the player really leaves
  it, and coming back through `backSpecialScene` neither counts another visit
  (`max-visits`) nor re-evaluates its `go-to`. Before, each round trip ran the departure
  hook, used up a visit, and could navigate away if the trip made a `go-to` condition true.

  ```js
  // An action run from a side panel, without leaving the current page.
  var run = engine.runInPlace("advisor.act", { followSingleChoice: true });
  if (run.completed)
    panel.innerHTML = run.content.map(ui.contentToHTML.convert).join("");
  ```

## Development

Install dependencies with `npm ci`. Run the test suite with `npm test` and check dependencies with `npm audit`.

## Build commands

- `dendrynexus-ten compile`: compile the authored game into `out/game.json`.
- `dendrynexus-ten make-html`: build the engine's classic browser shell. Add
  `--publish-game-lib` when that shell loads `source/lib/`; this requires
  `source/lib/index.js` and copies the directory to `out/html/lib/`.
  Add `--publish-game-assets` to validate and publish `source/img/` and declared
  locales' runtime `content.json`/`ui.json` files. Missing required inputs fail;
  untranslated entries warn and keep English fallback. Reports are excluded.
- `dendrynexus-ten audit`: check compiled scene code for browser globals and,
  when supplied by `dendrynexus.audit.mjs`, validate widget and derivation names.
- `make-html --unminified` leaves `core.js` readable. `--pretty` is an older alias;
  the default build minifies it with Terser.

This CLI does not build a project's separate Vue/Vite UI. In Route to Ítaca,
`npm run build:classic` combines the old UI build, library/asset publication and
the project audit. `npm run audit` runs the engine's compiled-content audit and
runtime asset validation together. `npm run package` builds both UIs and stages
them locally; these project commands are defined in the repository root.

## Core features (from DendryNexus)

### Hands

A scene with `is-hand: true` is presented as a hand: its choices are shown as the decks,
the hand cards, and the pinned cards.

### Decks

A scene with `is-deck: true` (no text, a set of tag choices) is a draw pile. Drawing picks
a random available scene from the deck's potential choices. `card-image` sets the deck image.

### Cards

Scenes with `is-card: true` (or `is-pinned-card: true`) are cards — otherwise normal scenes,
and can lead to a chain of non-card scenes. Returning to the hand scene is done manually at
the end of a chain. `card-image` sets the card image.

### Stat checks

Combine `check-quality:` with `broad-difficulty:`/`narrow-difficulty:` and
`check-success-go-to:` / `check-failure-go-to:`. Selecting the scene rolls the check and
transitions accordingly; the scene's text is shown before the result.

## Debugging

Legacy (jQuery) UI: engine state is at `dendryUI.dendryEngine.state`, qualities at
`dendryUI.dendryEngine.state.qualities`. The new Vue app (`ui/`) drives the engine
headlessly via `ui/src/engine/`.
