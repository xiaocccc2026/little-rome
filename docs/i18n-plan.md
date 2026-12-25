# Little Rome Internationalization and Browser Save Plan

## Goals

- Provide complete **zh-TW (Traditional Chinese)**, **en (English)**, and **ja (Japanese)** user interfaces.
- Keep all user-visible copy outside application code in locale resources.
- Preserve the selected language and game progress locally in the browser.
- Make translation fallback predictable and prevent a locale key from rendering in production.
- Keep localization and IndexedDB work incremental, testable, and independent of the game engine.

## Scope

### In scope

- Menus, labels, buttons, dialogs, notifications, settings, onboarding, accessibility text, and in-game text.
- Locale names and locale selection.
- Date, time, number, currency, unit, plural, and relative-time formatting.
- Text direction (current locales are left-to-right only).
- Browser save/load, autosave, save migration, import/export, and storage failure handling.

### Out of scope

- Translating third-party assets or remote API content that is not controlled by Little Rome.
- Server-side accounts or cloud synchronization.
- Human translation of every future image embedded into a source asset.

## Locale Model

Use locale identifiers as directory and resource names:

```text
src/locales/
  zh-TW.json
  en.json
  ja.json
```

Recommended runtime shape:

```text
src/i18n/
  index.ts
  types.ts
  format.ts
  loader.ts
```

Keep resources in a nested, feature-oriented structure:

```json
{
  "app": {
    "title": "Little Rome",
    "language": "Language"
  },
  "menu": {
    "newGame": "New Game",
    "continue": "Continue",
    "settings": "Settings"
  },
  "save": {
    "saved": "Saved",
    "saveFailed": "Could not save. Your browser storage may be unavailable."
  }
}
```

Add a stable key for every string. Keys describe the meaning or location, not the English text.

## Languages and Fallback

| Locale | Status | Role |
| --- | --- | --- |
| `zh-TW` | Required baseline | Default for Traditional Chinese browsers |
| `en` | Required baseline | Default fallback and broad browser fallback |
| `ja` | Required baseline | Japanese UI |

Resolution order:

1. Exact stored or browser locale.
2. A supported language-only match, for example `zh-TW` for `zh-Hant-TW`.
3. `zh-TW` for `zh` and Traditional Chinese variants.
4. `ja` for Japanese variants.
5. `en` fallback.
6. If a key is missing in the active locale, fall back to `en`.

Store the user's explicit language choice separately from the detected browser locale. It should only change after the user chooses a language in settings.

Use canonical locale tags in resource names and persisted values. Normalize values such as `zh_TW`, `zh-tw`, and `zh-Hant-TW` at the locale boundary rather than scattering aliases through the UI.

## Externalized String Rules

Externalize:

- JSX/HTML text and template literals presented to users.
- Button, menu, tooltip, title, label, placeholder, and aria-label text.
- Dialogs, toast messages, confirmation text, validation errors, and event logs.
- Game names, status effects, instructions, and tutorial copy.
- Empty, loading, success, warning, and error states.
- Text included in generated images, PDFs, exports, or social-share output.
- Dates and locale-dependent numbers.

Do not externalize:

- Internal IDs, enum values, log categories, analytics names, or CSS classes.
- URLs, protocol values, and generated debug diagnostics.

Use a small typed translation API, for example:

```ts
t("menu.newGame")
t("save.slotsWithCount", { count: 3 })
t("game.turn", { turn: 12 })
```

Interpolation values must be passed as variables, not assembled into a translated sentence. Each locale resource owns word order and grammar.

Use ICU-style plural and cardinal rules if the existing stack supports them. Otherwise, provide complete alternative keys and document why pluralization is needed. At minimum, cover:

- Zero/one/many slot counts.
- A number of buildings, units, citizens, turns, and other repeated game concepts.
- Relative and absolute time.

Use the platform `Intl` APIs for formatting:

- `Intl.Locale`
- `Intl.NumberFormat`
- `Intl.RelativeTimeFormat`
- `Intl.DateTimeFormat`
- `Intl.ListFormat` where natural lists are displayed.

Do not concatenate translated fragments. Avoid baking punctuation, articles, abbreviations, or line breaks into source strings. Allow room for longer German-like expansions and Japanese/Chinese differences in layout.

## Resource Loading and Bundling

- Bundle locale resources as JSON modules or lazy-load them from static assets.
- For this small three-locale application, load the active locale and English fallback eagerly or with no more than two locale requests.
- Preload the user's persisted locale before the first game view renders.
- Enforce that the initial HTML does not show a visible locale flash such as a brief English/zh-TW mixture.
- Cache loaded resources in memory and return the same data shape for all locales.
- Include a content digest or app-versioned resource URL in production builds if static caching could serve stale resources.

For each locale, ship an English key manifest and fail CI if:

- A locale resource has an unknown key.
- A locale is missing a key from the base English resource.
- A string contains placeholder syntax that is not supplied by the translation API.
- Tests detect a raw user-facing string in application code.

## Runtime Architecture

Create the i18n module only after the selected locale and English fallback are available. Expose:

```text
getLocale()
setLocale(locale)
t(key, params)
formatNumber(value)
formatDate(date)
formatRelativeTime(value, unit)
```

Changing locale must:

1. Validate and persist the new canonical locale.
2. Load the locale and fallback resources.
3. Replace i18n state in one transaction.
4. Notify subscribed UI components.
5. Update `document.documentElement.lang`.
6. Update the document title and accessible live-region language where appropriate.

Components should not perform ad hoc lookups or own local copies of translated text. Store and format values at render time, then rerender through i18n state subscriptions.

## Persistence with IndexedDB

Use a dedicated database, for example `little-rome`, with a versioned schema:

```text
Database: little-rome
Object stores:
  settings
  saves
  metadata
```

Suggested `settings` object shape:

```ts
type Settings = {
  locale: "zh-TW" | "en" | "ja";
  localeDetected: boolean;
  soundEnabled: boolean;
  reducedMotion: boolean;
  updatedAt: number;
};
```

Suggested `saves` object shape:

```ts
type SaveEnvelope = {
  id: string;
  slot: number;
  appVersion: string;
  saveSchemaVersion: number;
  locale: "zh-TW" | "en" | "ja";
  createdAt: number;
  updatedAt: number;
  playTimeSeconds: number;
  state: unknown;
};
```

Store game state separately from presentation or translated text. Snapshot the locale alongside the save for diagnostics and future locale-specific behavior, but do not translate save data on load.

## Browser Save Behavior

- Use IndexedDB for autosave and manual save slots.
- Put UI settings and save envelopes in the same database but separate object stores.
- Preserve at least one manual-save slot and one current autosave slot.
- Autosave after meaningful state commits, with debounce and a bounded save queue; never write during every animation frame.
- Use Web Locks or an in-process write queue to avoid interleaving overlapping writes.
- Assign monotonically increasing revision numbers to saves and merge or reject stale writes.
- Treat a successful transaction commit as saved; use no success UI before `onsuccess`.
- If IndexedDB is unavailable or quota is exceeded:
  - Display a localized warning.
  - Keep the in-memory game intact.
  - Offer download/export of the current save if the app already supports exports.
  - Retry transient writes with bounded backoff.
  - Do not silently replace an existing save.
- Run save writes and migrations inside transactions.
- Prevent closing or reload from losing the latest change by scheduling a final save and handling `pagehide`/`visibilitychange` best-effort.

For browser safety:

- Never access `window.localStorage` for canonical game state; use it only for non-critical preferences if IndexedDB is unavailable.
- Never place secrets or account credentials in browser save state.
- Pin save state to the app origin and database name.
- Use a content digest or signed checksum if save corruption detection becomes necessary.

## Save Migration

Add a `saveSchemaVersion` to every save envelope and increment it with each incompatible state change.

Implement migrations as an ordered version pipeline:

```text
1 -> 2 -> 3
```

- Store the migration target and source version in the envelope.
- Run migrations in a dedicated transaction.
- Write a migrated save to a backup object store or keep the previous envelope in a backup field.
- Validate every migration's output against a runtime state validator.
- Never mutate a partially migrated object.
- If migration fails, keep the original save and surface a localized recovery error.

Database upgrades use `indexedDB.open(databaseName, nextDatabaseVersion)`. Upgrade migrations must create stores and indexes without assuming browser code has already loaded application state.

## Recommended Save Indexes

Index:

- `saves.slot`
- `saves.updatedAt`
- `saves.appVersion`
- `saves.saveSchemaVersion`

Use a unique index or explicit application guard for the selected autosave slot. Save IDs remain stable for manual save updates.

## Import and Export

Support a versioned JSON envelope for portable saves:

- Export with `application/json` and a descriptive `.little-rome-save.json` filename.
- Import before overwriting a slot.
- Validate schema version and app compatibility.
- Offer migration of compatible old saves.
- Reject unknown, corrupted, encrypted, or unsafe state.
- Confirm overwrite and locale changes before applying imported state.

## Browser Compatibility and Security

- Feature-detect IndexedDB and show localized unavailable-storage states.
- Preserve private-browsing behavior differences: browsers may permit writes but evict data more aggressively.
- Never store translated strings or DOM nodes in IndexedDB.
- Sanitize or escape translated and imported text before rendering HTML.
- Use text nodes or framework escaping rather than `innerHTML`.
- Clear in-memory save and settings state on explicit reset/delete actions.

## Testing

### Automated translation tests

- Every key exists in `en`, `zh-TW`, and `ja`.
- Placeholder names match across locales.
- Pluralization keys provide valid branches.
- English fallback handles missing keys.
- Locale detection resolves to a supported locale.
- Locale switching updates the `<html lang>` and visible UI.
- Formatted numbers and dates use the active locale.
- Translation resources contain no `[object Object]`, whitespace-only values, or raw fallback markers.

### IndexedDB tests

- Open and upgrade the database.
- Create, update, and delete manual and autosave records.
- Reject stale or invalid saves.
- Preserve state on transaction success and rollback on failure.
- Upgrade save-schema versions through every migration.
- Recover from quota and unavailable-storage errors.
- Import and export complete save envelopes.
- Survive reload and repeated page close/reopen cycles.

Run browser tests in Chromium and at least one WebKit or Firefox build. In manual QA, use fresh profiles and blocked/private storage profiles.

## Implementation Phases

1. **Foundation**
   - Add locale types, JSON resources, fallback resolution, and a typed `t()` API.
   - Externalize navigation and settings strings first.
   - Establish English as the key and test manifest.

2. **Core UI**
   - Externalize menus, dialogs, toasts, game status, and accessibility copy.
   - Add locale formatting helpers and locale-switch UI.
   - Add missing-key and placeholder validation to builds.

3. **Persistence**
   - Introduce the versioned IndexedDB wrapper.
   - Add settings and save stores, typed repositories, and save queueing.
   - Implement autosave/manual-save flows and storage failure states.

4. **Migration and Recovery**
   - Add save-schema migration pipeline and backup behavior.
   - Add import/export validation.
   - Test quota, corruption, blocked storage, and stale-write scenarios.

5. **Completion**
   - Complete game-copy translation review.
   - Run pseudo-locale/layout tests and full browser regression tests.
   - Verify that no locale or save feature depends on network connectivity.

## Acceptance Criteria

- The application ships complete `zh-TW`, `en`, and `ja` resources.
- No new user-visible copy bypasses the locale API.
- A selected locale persists across reload and browser restarts.
- IndexedDB stores settings and versioned game saves in separate object stores.
- Autosave, manual save, reload, migration, and failure states are verified.
- Missing locale keys fall back to English instead of leaking internal keys.
- Browser use remains functional offline when the static app bundle is already available.

## 三語對照表（#68）

一樣東西一個名字。加新的字之前先查這裡，改名字也要改這裡。

| 中文 | English | 日本語 | 說明 |
| --- | --- | --- | --- |
| 住宅 | home | 住宅 | 房子的等級名稱（帳篷、茅草屋…）另外算 |
| 道路 | road | 道路 | 日文動詞用「敷く」「延ばす」 |
| 麥田 | wheat farm | 麦畑 | 種小麥的；「農場／farm／農場」是麥田和蔬菜農場的總稱 |
| 蔬菜農場 | vegetable farm | 野菜農場 |  |
| 陶器工坊 | pottery workshop | 陶器工房 | 做出來的貨是「陶器／pottery／陶器」 |
| 橄欖園、榨油坊 | olive farm, oil press | オリーブ園、搾油所 |  |
| 葡萄園、釀酒坊 | vineyard, winery | ぶどう園、ワイン醸造所 |  |
| 浴場 | bathhouse | 浴場 | 英文不寫 baths |
| 劇場 | theatre | 劇場 | 英文用英式拼法（theatre、neighbour、storey） |
| 消防隊 | fire station | 消防隊 |  |
| 小神殿 | small temple | 小神殿 | 開城的大神殿仍叫神殿 |
| 診所 | clinic | 診療所 |  |
| 城市評價 | city rating | 都市の評価 | 四項：信仰 faith 信仰、醫療 health 医療、治安 safety 治安、繁榮 wealth 繁栄 |
| 糧倉、倉庫 | granary, warehouse | 穀物庫、倉庫 |  |
| 碼頭 | dock | 埠頭 | 不寫 harbour、港、波止場 |
| 碼頭交易 | dock trade | 埠頭の取引 |  |
| 城牆 | walls | 城壁 |  |
| 凱旋門 | triumphal arch | 凱旋門 | 按鈕和短句可以只寫 arch |
| 第納里 | denarii | デナリウス | 不縮寫成「デナリ」 |
| 顧問 | advisor | 顧問 |  |
| 下令 | orders | 命令 | 面板的分頁 |
| 確定、換一塊、取消 | Build here, Another spot, Cancel | ここに建てる、別の場所、やめる | 文章提到按鈕要一字不差，測試會檢查 |
| 儲存、讀取、存檔 | save, load, save | セーブ、ロード、セーブデータ |  |
| 招募員 | recruiter | 採用係 |  |
| 名分 | rank | 格 | 小村、村鎮、城鎮、羅馬的城 |
| 設定 | settings | 設定 |  |
| 新手引導 | first steps | 最初の手引き |  |
| 環境音 | street sounds | 環境音 |  |
| 音效、配樂 | effects, music | 効果音、音楽 |  |
| 地圖標籤 | map labels | 地図のラベル |  |
| 競技場 | arena | 闘技場 |  |
| 水道橋 | aqueduct | 水道橋 |  |
| 噴水池 | fountain | 噴水 |  |
| 水源 | spring | 水源 |  |

語言存在 `localStorage`（`src/settings.js`），城市的存檔照舊在 IndexedDB。
