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

**Content is data.** `src/data/{foods,health,care}.json` are the source of truth. `src/data/schema.ts` defines them with zod, but the app imports only its types, so validation happens in `tests/content.test.ts` and never at runtime. That test also encodes medical safety rules (no dosages, honey red before 12 months, choking hazards never green, no homeopathy for life-threatening entries). Treat a failure there as a content error, not as a test to relax. Read `CONTENT_GUIDE.md` before changing entries; never add a source URL that has not been opened.

**Age drives everything.** The stored age is months plus a start date, so it advances by itself (`src/lib/age.ts`). Foods are rated per age group, and any text item can carry `minMonths`/`maxMonths` (exclusive). Always render items through `textsFor(items, months)`; rendering them directly would show, for example, honey remedies for infants. The Gemini prompt goes through the same filter.

**Search** (`src/lib/search.ts`) indexes single words. Fuse's fuzzy matching runs only for words of 5+ characters with no direct hit, because whole-entry fuzzy matching returned wrong medical topics. "No result" is a deliberate outcome, covered by tests.

**Gemini is optional and strictly separate** (`src/services/geminiService.ts`):
- `ask()` in `App.tsx` is the only caller of `askGemini`, triggered by a button or Enter. It must never run from `onChange`/`onInput`.
- The user's API key lives only in `localStorage` and is sent only as a header. Never put it in source, `.env` files or the repo.
- Cached answers are looked up during render under `query|ageGroup|entryId` and become invalid when the entry changes. Truncated answers and errors are not cached.
- Replies containing dosages are rejected. Red flags are sorted first and the homeopathy disclaimer is added by the app rather than trusted to the model. AI text is rendered as plain text only.
- A new external endpoint must be added to `connect-src` in `vite.config.ts`.

**Sheets and the back button.** `Sheet` pushes a history entry, and `MainActivity.java` maps Android's back button to WebView history. Close sheets with `history.back()`, not by resetting state, or the history gets out of step. React StrictMode is off because its double mount would push two entries.

**Relative paths.** `base: './'` is required because Pages serves from `/<repo>/` and Capacitor from the root.

**Android.** `android/` is committed and has manual changes (backup disabled so the key is not uploaded, back handling, splash theme, `appVersionCode` property), so do not regenerate it with `cap add`. The service worker is not registered inside Capacitor.
