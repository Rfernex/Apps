# Apps

Personal browser apps, served by GitHub Pages at https://rfernex.github.io/Apps/.

- **[Hours & Days](hours/)**: time tracking by week, against objectives and a plan.
- **[Expense Tracker](ledger/)**: income, spending and the remaining reserve.
- **[Admissions](phd/)**: PhD applications, referees, letters and deadlines, with notes on research fit.
- **[Italiano](italian/)**: Italian vocabulary, grammar lessons, verb tables and translation.
- **[Reading Room](reading/)**: reading progress over a Zotero library.
- **[GRE Quant Quest](gre-quest/)**: GRE quantitative practice. A private app: only a connect page is published.
- **[Viewing Room](viewing/)**: YouTube videos from chosen channels, sorted by topic, with a daily limit on entertainment. The channel list is entered on each device and is not in this repository.

## Private app

The connect page of the private app needs its owner's key. The private app is published as one encrypted bundle (`private.bin`, AES-GCM with a 256-bit key, version in `private.json`). With the key, `shared/private-gate.js` decrypts the bundle into the browser's cache, and the app's service worker (`shared/private-sw.js`) serves the app from there, also offline. Newer bundles are installed in the background. The key reaches a device through an unlock link whose key part follows a `#`, which browsers never send to a server. Without the key, nothing beyond the connect page can be read.

## Data

Admissions contains short notes on named researchers (`phd/research-fit.md`, `phd/data/research-fit.json`, `phd/research-data.js`): their institution, research fields and published work, taken from public sources such as university pages and bibliographic records, with the owner's own assessment of how each fits the owner's research interests. The other apps contain no personal data. Everything entered is kept in the browser's local storage on the device that uses them, and is never sent to the publisher. An optional sync feature stores a copy in a private GitHub repository chosen by the user, through the GitHub API, with the user's own token. Each app can also save and restore a backup file.

## Outside services

Except for Viewing Room, the pages load nothing from outside services: fonts, MathJax and PDF.js are hosted in this repository. The GitHub API is called only when sync is turned on with a token. Some features of Admissions, Italiano, Reading Room and GRE Quant Quest call further services when used (translation, literature search, Zotero, language models). Viewing Room uses YouTube API Services with the user's own key, YouTube images and YouTube's player. The pages carry a no-index tag.

## Third-party material

- Fonts in `shared/fonts/files`: Archivo, JetBrains Mono, Zilla Slab, IBM Plex Mono, Source Sans 3 and Spectral, under the SIL Open Font License 1.1 (see `shared/fonts/LICENSE.md`).
- `shared/mathjax`: MathJax 3.2.2, under the Apache License 2.0 (see `shared/mathjax/LICENSE`).
- `ledger/vendor` and `italian/vendor`: Mozilla PDF.js 3.11.174 and 5.6.205, under the Apache License 2.0 (see the `PDFJS-LICENSE` file in each folder).
- `italian/data/verb*.json`: adapted from Ian Hamlin's verb-data, from English Wiktionary, under CC BY-SA 3.0 (see `italian/ATTRIBUTION.md`).

The privacy notice for rfernex.github.io, which covers these pages, is at https://rfernex.github.io/legal.html.
