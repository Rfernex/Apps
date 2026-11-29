# Reading Room

Static, installable reading tracker. The published Zotero snapshot contains bibliographic metadata, exact collection paths, attachment filenames/fingerprints, and detected chapter titles/page boundaries. It excludes book text, notes, annotations and attachment files.

## Library and collections

The bundled snapshot now includes 357 records and 32 Zotero collection paths. Multiple collection memberships are retained; parent filters include child collections. PDF title pages and metadata provide titles where usable, with fuller Zotero titles retained when PDF metadata is generic or incomplete. Titles and categories remain editable.

New snapshot revisions refresh metadata while preserving reading progress, summaries and manual title/category edits. Newly discovered records are added; previously deleted records from the old snapshot are not automatically restored. **Refresh Zotero metadata** explicitly adds missing records. JSON exports carrying collection membership preserve it; CSL exports without collections use category suggestions instead.

## Full books and chapter checklists

Attach a complete PDF or EPUB once at its reading desk, or use **Attach full books** for filename-matched batch attachment. Original files are retained in IndexedDB on this device. No chapter-file uploads are needed. Known files reuse fingerprint-matched chapter maps; other PDFs use bookmarks, printed contents and heading detection. EPUBs use their navigation contents.

Chapter maps are included for 222 records. Remaining files did not yield reliable boundaries; scanned PDFs may need an OCR text layer. Detection is not infallible: check the source and use **Check pages** or **Adjust / add chapter** to correct physical PDF page boundaries. Do not interpret detected sections as an authoritative editorial division.

Check a chapter to mark it read. **Detailed AI summary** uses OpenRouter's `openrouter/free` model router after you confirm that chapter's text may be sent. It analyses long chapters in bounded sections, then synthesizes them into a developed recap with headings and source references. EPUB references identify sections rather than printed pages. AI-generated content can still misread or omit claims, so **Review summary** allows full editing, source comparison and marking a recap checked. Regeneration preserves the prior summary and your notes.

Book details you explicitly save (title, authors, year and collections) are treated as your edits and preserved when Zotero metadata is refreshed. Reading status, progress and your goal are also kept.

Reading XP and streaks reward checked chapters, never assumed comprehension or summary accuracy. Unchecking chapters updates progress. Removing a book does not alter Zotero.

## Research: building a corpus

**Research** searches the scholarly literature on any subject and collects what you keep into corpora. **Crossref** does the searching (no daily limit; three queries per search: everything, books and chapters, journal articles) together with an Open Library book search. **OpenAlex** then enriches the results by DOI in batches of 50 — one cheap request per 50 results — adding field-normalised citation percentiles, subjects, keywords, open-access links and abstracts. That is roughly 500 enriched searches a day without an OpenAlex key and 5,000 with a free one; when the allowance runs out, results still arrive from Crossref with a note. Results are ranked by Crossref relevance weighted by how much of the query the title carries and by citations, grouped by type (including working papers and preprints), and filtered locally by the subject fields you select (humanities, social sciences, economics and econometrics, psychology by default). OpenAlex can also be chosen as the search engine in Settings (sharper topic matching, about 100 searches a day without a key).

- **Refine before searching:** for a broad term (“venice”), the app first shows how the loaded results split — periods in time order (from OpenAlex keywords and dates in titles), research themes and related subjects, each with a count — with “Show all results” always first. Refining is instant and costs no requests. Choices in one group are alternatives; choices in different groups must all match. Refinements show as removable chips above the results. It can be switched off in Settings.
- **Signal score (0–100):** field- and year-normalised citation percentile, venue, work type and identifiers. It sorts evidence; it does not judge an argument.
- **Reviews and responses:** “Find reviews” (a free Crossref title search plus one cheap OpenAlex citing-works request) looks for published book reviews, comments, replies, replications, corrections and retraction notices that name the work, and flags critical wording in their titles or opening lines (a keyword hint, not a reading). Results are cached for 30 days.
- **Corpus:** “☆ Corpus” saves a source with a status (to read, key source, read, excluded) and your note. Corpora live in Reading Room’s own data, so they are part of its backups. A corpus can check reviews for every source at once, go to Zotero in one batch, or be exported as BibTeX, RIS or CSV.
- **Full texts** come only from legal sources (open-access copies, OpenAlex’s cached PDFs with a free key, Internet Archive). “Find a copy” links to your library, WorldCat and Google Scholar.
- The browser is shared with Italiano’s History page (`../shared/literature*.mjs`); the OpenAlex and Zotero keys are shared too, each app sending to its own Zotero collection.

## Storage and privacy

Book files, progress, summaries and notes stay in this browser/device by default. Online summaries require your own OpenRouter API key, saved in this browser's local storage and excluded from app backups. When you request an AI recap, the app extracts the selected chapter on-device, asks for confirmation, then sends that text directly from your browser to OpenRouter. The app is fixed to its free model router; it does not expose a model selector or request paid models. OpenRouter may pass text to a third-party model provider, and provider retention/training practices vary. Read [OpenRouter's privacy policy](https://openrouter.ai/privacy) before using online summaries and avoid sending text you do not want processed by these services. App backups include progress and recaps, but not original files or the API key; attach full books again after restoring on another device.

## Optional AI summaries

1. Create an OpenRouter account and generate an API key in its dashboard.
2. In Reading Room → **Settings**, paste the key and save. The key stays in that browser's local storage; never commit it or share it in chat.
3. Open a book and select **Detailed AI summary** for a chapter. Confirm the disclosure each time before its text is sent.

The client fixes requests to `openrouter/free`; there is no Worker, model selector or paid-model route. OpenRouter currently advertises up to 50 free requests per day, while upstream provider limits and availability vary. See [OpenRouter pricing](https://openrouter.ai/pricing/). A key check validates authentication without generating text. Because calls originate in your browser, OpenRouter and the selected provider receive chapter text; their data handling terms differ. The app does not access payment information, account billing or other financial resources.

Empty or truncated model answers are retried at most twice with a larger output allowance and low reasoning effort. Retries also count toward the provider’s request quota. Completed section analyses for up to three chapters are retained in this tab’s memory after a failure, so another attempt can reuse them. Reloading or closing the tab clears this temporary progress. Provider errors and quota limits are reported separately; unfinished answers are never saved as finished summaries.

## Checks

Run `node --test reading/tests/*.test.mjs italian/tests/*.test.mjs` from the repository root. `tools/apply_outlines.mjs` applies the same boundary rules used in-browser to locally extracted PDF bookmarks. `tools/enrich_epubs.py` reads an explicitly supplied copied Zotero database and storage folder; it publishes only EPUB title/navigation metadata.
