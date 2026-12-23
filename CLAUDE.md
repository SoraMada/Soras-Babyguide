# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Babyguide is a German-language, offline-first lookup app for parents of babies and toddlers (Vite, React, TypeScript, Tailwind, Fuse.js). One build in `dist/` serves both GitHub Pages and the Capacitor Android app. UI text, content and code comments are in German.

## Commands

```
npm run dev
npm run build                         # tsc + vitest + vite build; a content error fails the build
npm test
npx vitest run tests/content.test.ts  # one file
npx vitest run -t "Suche"             # tests matching a name
npm run check:links                   # fetches every source URL, needs network
npm run icons                         # regenerates PWA and Android icons from public/icon.svg
npm run android:sync                  # build, then copy dist/ into android/
```

The service worker and the CSP exist only in the production build. Check offline behaviour and anything that could violate the CSP with `npm run preview`, not `npm run dev`.

## Architecture

**Content is data.** `src/data/{foods,groups,ingredients,health,care}.json` are the source of truth. `src/data/index.ts` expands every `members` item of `groups.json` and `ingredients.json` (label ingredients and additives, marked `ingredient`) into its own entry that inherits the group's ratings and texts; `memberOf` marks these, and browse lists hide them. `src/data/schema.ts` defines them with zod, but the app imports only its types, so validation happens in `tests/content.test.ts` and never at runtime. That test also encodes medical safety rules (no dosages, honey red before 12 months, choking hazards never green, no homeopathy for life-threatening entries). Treat a failure there as a content error, not as a test to relax. Read `CONTENT_GUIDE.md` before changing entries; never add a source URL that has not been opened.

**Dishes** (`dishes.json`) only list basic ingredients that point to food entries. `src/data/dishes.ts` derives rating, allergens and notes from them: an ingredient that is red makes the dish red unless it is marked `skip` (left out for children). A dish whose slug matches an existing food is merged into that entry and can only become stricter. `ALLERGENS` there must be kept in step when ingredients with allergens are added.

**Age drives everything.** The stored age is months plus a start date, so it advances by itself (`src/lib/age.ts`). Foods are rated per age group, and any text item can carry `minMonths`/`maxMonths` (exclusive). Always render items through `textsFor(items, months)`; rendering them directly would show, for example, honey remedies for infants. The Gemini prompt goes through the same filter.

**Search** (`src/lib/search.ts`) indexes single words and tries steps from exact to loose: direct match, umlaut spelling, typo (Fuse proposes, an edit-distance check confirms), compound parts. A looser step runs only if the previous one found nothing, because loose matching returned wrong medical topics. "No result" is a deliberate outcome, covered by tests; the app then shows the `grundregeln-*` entries. E-numbers are joined into one token ("E 160 a" = "160a") and never matched fuzzily. When you add entries, run the tests: every title must still find its own entry first.

**Ingredient matching** (`createMatcher`, same file) maps names read from a photo to entries. It is deliberately much stricter than the search, because a match shows a verified traffic light. No match is better than a wrong one.

**Questions vs. terms.** `isQuestion()` decides locally whether the input is a free-form sentence that no single entry covers. Only then does Enter call Gemini, with the entry titles as a catalogue, and the ids it returns are shown as verified entries. Plain terms never use AI on Enter, to save the user's quota; the "KI" button in the search field (`askDirect`) is the explicit way to ask about them and uses the same catalogue request.

**Gemini is optional and strictly separate** (`src/services/geminiService.ts`):
- `ask()` in `App.tsx` is the only caller of `askGemini`, triggered by a button, or by Enter for questions. It must never run from `onChange`/`onInput`.
- `readLabel()` in `App.tsx` is the only caller of `scanLabel` (`src/services/labelScan.ts`): one request per photo, triggered by taking or choosing it. The photo is re-encoded (drops EXIF), kept in memory only for a retry, and never cached. Local entries override the model's rating; everything else is labelled unverified.
- The user's API key lives only in `localStorage` and is sent only as a header. Never put it in source, `.env` files or the repo.
- Cached answers are looked up during render under `query|ageGroup|entryId` and become invalid when the entry changes. Truncated answers and errors are not cached.
- Replies containing dosages are rejected. Red flags are sorted first and the homeopathy disclaimer is added by the app rather than trusted to the model. AI text is rendered as plain text only.
- A new external endpoint must be added to `connect-src` in `vite.config.ts`.

**Sheets and the back button.** `Sheet` pushes a history entry, and `MainActivity.java` maps Android's back button to WebView history. Close sheets with `history.back()`, not by resetting state, or the history gets out of step. React StrictMode is off because its double mount would push two entries.

**Relative paths.** `base: './'` is required because Pages serves from `/<repo>/` and Capacitor from the root.

**Android.** `android/` is committed and has manual changes (backup disabled so the key is not uploaded, `<queries>` so the camera opens, deletion of captured photos on start, back handling, splash theme, `appVersionCode` property), so do not regenerate it with `cap add`. The service worker is not registered inside Capacitor, which is detected by `'Capacitor' in window`. Importing `@capacitor/core` in web code would set that global and disable offline support on the website. Every push to `main` publishes the APK as a GitHub Release; `APK_URL` in `App.tsx` links to the latest one.
