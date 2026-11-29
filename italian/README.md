# Italiano

A static, installable Italian learning app at `/Apps/italian/`. Core study tools use native browser APIs and local files; translation uses MyMemory. Optional AI language guidance uses the OpenRouter key saved in Reading Room on the same browser origin.

## Features

- 1,631 distinct words from the owner's two vocabulary PDFs, with source/day/level references and duplicate merging.
- 50 substantive booklet lessons with complete source text, one daily recommendation, quizzes, and 30 separate workbook exercises. Thirty-two numbered vocabulary, practical-language and study sections are references, excluded from lesson counts and daily rotation. Booklet lessons and references can be removed from the active library and restored later; that choice travels in progress backups. Twelve authored supplementary lessons have structured rules, contrasts, examples, practice and a quiz. The lesson on cui and related relative pronouns is available directly under Grammar → Supplements; other supplements can be discovered through translation.
- Useful sentence cards, pronunciation with device speech synthesis, recall/choice/typing practice, and spaced review scheduling.
- History of Italy: a browser for the scholarly literature on any topic (OpenAlex and Open Library), with abstracts, a citation-and-venue signal score, legal full-text links and one-click export to Zotero. Earlier history notes remain editable below it.
- 439 course verbs cached on first installation; 12,348 dictionary entries across lazy-loaded letter partitions. Simple and compound tenses, selectable agreement, and explicit handling of unsupported verbs.
- French ↔ Italian and English ↔ Italian translation. Saves sentence cards, looks up missing vocabulary and adds recognized new grammar lessons without duplicates. Source text goes to MyMemory; local grammar analysis is a limited pattern matcher, clearly labeled in the interface.
- Optional contextual grammar and practice recommendations for translated sentences. The **Write & learn** tab asks the learner to draft Italian, confirms the intended meaning in English, then reveals an explained correction. It prepares the interpretation and provisional correction in one AI request, revealing the correction only after confirmation. Editing the English meaning requires another request. Corrected sentences can be saved as cards. It uses the same `openrouter/free` request route as Reading Room, after named free Gemma endpoints proved unreliable in Italiano; the actual model is shown with each answer. The browser-stored Reading Room key is never committed to the repository. Learner-error correction still requires human review.
- Active-study timer (focused tab only; pauses after 2 minutes idle), daily goals, streaks, XP, levels, badges and seven-day activity chart.
- Local CSV/TSV and text-PDF import from Cards or Grammar: editable preview, column matching, source references, duplicate skipping and atomic save. Book reading import repairs explicit PDF line-wrap hyphenation, excludes grammar-only words, leaves one-off vocabulary unchecked for review, and routes possible historical names to source-backed notes. Imported lessons and history notes are included in backups. Scanned PDFs require OCR first.
- JSON backup/restore; local-only progress. There is no automatic cross-device sync.

## Develop and test

Serve the repository root, not just this subfolder:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765/italian/`.

After changing any app source, refresh the service worker hash and icon URLs:

```sh
python3 build/build_italian.py
node --check italian/app.mjs
node --check italian/core.mjs
node --check italian/sw.js
node --test italian/tests/core.test.mjs italian/tests/imports.test.mjs
```

Browser tests use Playwright and a local Chrome installation, with the server running:

```sh
node italian/tests/browser.cjs
node italian/tests/timer.cjs
node italian/tests/import-browser.cjs
node italian/tests/language-coach-browser.cjs
```

Set `PLAYWRIGHT_MODULE` to a Playwright installation path if it is not on Node's module path. `BROWSER_CHANNEL` defaults to `chrome`; `ITALIAN_TEST_URL` defaults to the localhost URL above. Browser tests use disposable profiles and mock translation responses to avoid exhausting the free allowance. They cover all four language pairs, automatic additions, offline navigation, cached additional verbs, backup restoration, mobile overflow, and quota/length errors.

## Content maintenance

Grammar and sentence material is stored directly in `data/lessons.json`, `data/references.json`, `data/supplements.json` and `data/sentences.json`. References have no completion button and never contribute to lesson progress. Imported material is stored only in the user’s browser state (`importedLessons` and `customCards`), and travels in JSON backups. These are source files, not disposable build outputs. The import script only regenerates vocabulary, workbook and conjugation data:

```sh
python3 build/import_italian.py --materials /path/to/Italian --verbs /path/to/verb-data
python3 build/build_italian.py
```

The importer needs `pypdf` and a checkout of `https://github.com/ian-hamlin/verb-data`. See `ATTRIBUTION.md` for licenses and editorial changes. Full original PDFs are not published.

## Deployment

Commit this directory, the root landing-page link and build scripts, then push to the existing GitHub Pages branch. No extra hosting provider is required. The first visit must finish loading before offline use. iPhone: Safari → Share → Add to Home Screen. Android: browser → Install app.

Service-worker cache names and cleanup are scoped by app. Changes to sibling app workers in this feature prevent them from clearing Italiano's cache on the shared GitHub Pages origin.

## Known boundaries

- New translations need a connection and depend on a free external service (5,000 characters/day anonymous allowance; 500 UTF-8 bytes/request). Word lookups share that allowance. Failures do not create guessed vocabulary meanings. Low-confidence shared-memory sentence matches require selecting an alternative before learning; uncertain isolated-word matches are skipped.
- Without an OpenRouter key, the translator still uses its local pattern guide and finite authored grammar rules. AI explanations and writing feedback need a connection and should be checked against the booklet when uncertain. OpenRouter's free-account daily request allowance is shared by Italiano, Reading Room and History; provider fallback helps only when one model is unavailable.
- The conjugation source can include old or regional entries. The UI links each verb to Wiktionary. Context-dependent auxiliaries and participle agreement beyond the selected subject gender may require judgment.
- Speech availability depends on the device. Progress is local; clearing browser/site data can erase it. Use backups to preserve or move it.

## Import details

CSV templates are available inside each importer and in `templates/`. Comma, semicolon and tab delimiters, UTF-8 BOMs, quoted fields and multiline text are supported. Header aliases include Italian, English and French names; column mapping can be adjusted. PDF extraction uses a vendored Mozilla PDF.js 5.6.205 worker (Apache-2.0) entirely on the device, including offline after the app shell installs. It prioritises bilingual table rows for vocabulary and infers lesson headings from typography. Preview matters for unusual layouts. Files are capped at 20 MB, PDFs at 150 pages, CSVs at 5,000 rows. Missing translations are never invented.

Optional `ITALIAN_VOCAB_PDF` and `ITALIAN_BOOKLET_PDF` environment variables let the import browser tests exercise real local course PDFs. The parser was checked against all 1,412 rows of the supplied 30-day vocabulary PDF.

## History of Italy: the literature browser

Book vocabulary analysis runs in a module worker, with a yielding fallback for direct-file previews. Review lists are paginated. It does not scan books for history notes: capitalized-only names and grammar fragments are excluded from vocabulary candidates, and candidates must match complete source tokens.

**History of Italy** finds what historians have written; it does not summarise, draw on Wikipedia or generate anything. A search runs Crossref queries (no daily limit) plus an Open Library book search; OpenAlex then enriches the results by DOI (citation percentiles, subjects, free full texts, abstracts) and they are limited by default to the humanities and social sciences. OpenAlex can be chosen as the search engine in settings, which also adds an Italian-language query. Results are merged and de-duplicated, then grouped by type (books, chapters, articles, reviews, theses) and filterable by field, language, year range, free full text, abstract and score; “Load more” fetches the next page.

- **Refine before searching:** a search term first offers periods (in time order), research themes and related subjects drawn from OpenAlex, with “Search all” always available; refinements stay visible as removable chips. Can be switched off in the History settings.
- **Signal score (0–100)** for sorting, not judging an argument: field- and year-normalised citation percentile from OpenAlex (55), venue (core or peer-reviewed journal, academic press: 25), work type (12) and identifiers (DOI, ORCID: 8). Retracted work scores 0; works under two years old are flagged as still accruing citations. Books found only in Open Library are scored on editions and publisher and say so.
- **Full text, legal sources only:** open-access PDFs and repository copies listed by OpenAlex, OpenAlex’s cached PDFs (free OpenAlex key) and Internet Archive reading or lending. Otherwise “Find a copy” links to your library (optional search template), WorldCat and Google Scholar. Shadow libraries are deliberately not linked.
- **Zotero:** paste a Zotero API key with library and write access once (Settings in the History page). “+ Zotero” adds the item to a collection (default “Italian history”, created if missing), tagged with the search, with the open-access PDF attached as a link. “RIS” downloads a citation file instead.
- The OpenAlex and Zotero keys and the library template stay in this browser’s local storage and are not part of app backups. Only the search terms go to OpenAlex and Open Library.

Public services: [OpenAlex](https://docs.openalex.org/), [Open Library search](https://openlibrary.org/dev/docs/api/search), [Zotero Web API](https://www.zotero.org/support/dev/web_api/v3/start). Without a key OpenAlex allows roughly 100 searches a day per browser.

### Weekly Italian news

The News tab prepares six distinct topics automatically on first opening each
week, using the OpenRouter key already saved in Reading Room on the same origin.
Italian and English versions are generated together, with citations and vocabulary
that can be saved to cards. Requests run sequentially; completed topics are saved
immediately, and Pause/Resume preserves progress. Eight editions remain locally.

`tools/collect_italian_news.py` gathers a rolling seven-day pool from Italian ANSA,
Rai and Istat feeds. It retains dated public extracts (maximum 180 words per source)
and links, not complete articles. Unavailable feeds are recorded in the dataset;
insufficient or stale pools cannot generate a new edition. The scheduled GitHub
workflow refreshes this pool daily. The workflow explicitly requests a Pages rebuild after updating the pool,
because workflow-token commits do not trigger one automatically.
No API key or AI-generated user edition is published in the repository.

Validation: `node --test italian/tests/news.test.mjs italian/tests/core.test.mjs
italian/tests/service-worker.test.mjs`.
