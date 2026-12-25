# Search and AI visibility (SEO / AIO)

Goal: when people ask search engines or AI assistants (Google, Bing, ChatGPT, Perplexity, Claude,
Google AI Overviews) about Wei-Ping Chan / 詹偉平, BioNarr, the SOS Foundation, multispectral imaging
or natural digital twins, they find this site and cite it correctly, in English and in 中文.

Run `python tools/build.py` after any content change. It keeps everything below in sync and checks it.

## 1. Bilingual strategy (chosen 2026-12-03)

- Every page and post exists at two URLs: English at the root (`/index.html`, `/blog/<slug>.html`)
  and a static 中文 copy under `zh/` (`/zh/index.html`, `/zh/blog/<slug>.html`).
- The 中文 copy is the same HTML (both languages are in every page, so the in-page EN / 中文 toggle
  keeps working) with `<html lang="zh-Hant" data-reading="zh">`, a 中文 `<title>`, description,
  Open Graph and Twitter tags, `og:locale` `zh_TW`, JSON-LD in 中文 (`inLanguage: zh-Hant`), and a
  **self canonical**.
- Both copies carry reciprocal `hreflang="en"`, `hreflang="zh-Hant"` and `hreflang="x-default"`
  (English). `sitemap.xml` lists both URLs of every page with the same alternates.
- Internal links in the static HTML stay inside one language (zh copies link to zh copies), so
  crawlers find each language as a complete site.
- The in-page toggle switches language without a reload and adds `?lang=zh` (or `?lang=en` on a
  zh copy) to the URL and to internal links. When an English URL is read in 中文, `main.js` points
  `link[rel=canonical]` and `og:url` at the zh copy, so the parameter URL never competes as a
  duplicate. Crawlers that do not run JavaScript never see parameter URLs (no static link carries one).
- Why not separate per-language HTML with only one language inside (the old `build_i18n.py`
  approach)? The toggle, the shared scripts and the blog engine all expect both languages in the
  DOM; keeping one document per page with two indexable entry points is simpler and keeps both
  languages in sync by construction. The cost is that each copy also contains the other language
  (hidden by CSS); `lang` attributes on every block tell search engines which text is which.
- Spanish was dropped in this version. The old `es/*.html` URLs are noindex redirect stubs to the
  English pages (known gap; a third language would need a third string set in every page).
- Old URLs kept: `zh/index.html`, `zh/projects.html`, `zh/collaborators.html` are now real 中文 pages;
  `colleberators.html`, `home.html`, `illustrations.html` and `es/*.html` redirect (meta refresh +
  `location.replace` + canonical to the target + `noindex, follow`). The list lives in
  `data/site.json` → `redirects`.

## 2. What is generated where

| Piece | Where | Source of truth |
|---|---|---|
| `<title>`, description, canonical, hreflang, Open Graph, Twitter, icons | `<!-- build:head -->` in the five pages | `data/site.json` → `pages` |
| Same for posts | post `<head>` (hand-written) + `<!-- build:alternates -->` | the post file; 中文 copy from `data/blog-posts.js` |
| JSON-LD | `<!-- build:jsonld -->` in every page and post | `data/site.json`, `data/talks.json`, `data/blog-posts.js` |
| Talks cards (static) | `index.html` `<!-- build:talks -->` | `data/talks.json` (via `tools/render_talks.py`, same markup as `main.js`) |
| Latest posts, blog list, tag chips | `index.html` `<!-- build:latest-posts -->`, `blog.html` `<!-- build:blog-list -->` | `data/blog-posts.js` |
| "More posts" (static fallback) | each post `<!-- build:more-posts -->` | `data/blog-posts.js` |
| 中文 copies | `zh/` | the English pages |
| `sitemap.xml` | root | generated; `lastmod` changes only when a file changes |
| `llms.txt`, `llms-full.txt` | root | `tools/llms-template.md` + generated lists + post text |
| `robots.txt` | root | hand-written |
| Search console verification | `google65d413e7036c16a5.html`, `BingSiteAuth.xml` | keep as they are |

## 3. JSON-LD map

| Page | Types |
|---|---|
| `index.html` | `WebSite`; `ProfilePage` (mainEntity Person); `Person` (name, alternateName 詹偉平 / WP Chan, jobTitle ×3, worksFor BioNarr + SOS, affiliation Harvard OEB, alumniOf, award, knowsAbout, sameAs LinkedIn / GitHub / Scholar / Instagram); `Organization` BioNarr; `NGO` SOS Foundation (url https://www.sos-network.org/, `nonprofitStatus` Nonprofit501c3); 6 × `ScholarlyArticle`; `VideoObject` for the intro film (self-hosted MP4) and the two SOS films; one `Event` per talk (performer Person, date, place, event page, `recordedIn` VideoObject when there is a recording) |
| `about.html` | `WebSite`, `AboutPage`, full `Person`, organizations, `BreadcrumbList` |
| `projects.html`, `collaborators.html` | `WebSite`, `CollectionPage`, `Person` (short), `BreadcrumbList` |
| `blog.html` | `WebSite`, `Blog` with `blogPost` list, `BreadcrumbList` |
| `blog/<slug>.html` | `BlogPosting` (headline, alternativeHeadline in the other language, dates, wordCount, keywords, author(s), image), `BreadcrumbList` |

No invented data: YouTube upload dates are only included when present in the data
(`videoUploadDate` in `data/talks.json`, `uploadDate` in `data/site.json` → `videos`). Google shows
video rich results only with an upload date, so adding them (from YouTube Studio) is worthwhile.

## 4. Crawler-visible content

AI crawlers read raw HTML and mostly do not run JavaScript. Everything important is in the static
HTML: roles, projects, research text, all six publications, the collaborator list and photo
captions, the latest posts, the blog list, every talk card (titles, events, dates, languages, links,
image alt text), and the full text of every post in both languages. JavaScript only adds behaviour
(language toggle, palettes, video previews, map zoom, marquee, zoom).

## 5. Limits worth knowing

- `robots.txt` and `llms.txt` count only at the **domain root** (`https://wpchanwork.github.io/robots.txt`).
  This site lives under `/wei-ping_chan/`, so the copies here are documentation. To make them
  official, either create a `wpchanwork.github.io` repository with `robots.txt` (paths already
  include `/wei-ping_chan/`) and `llms.txt`, or better:
- **Recommended: a custom domain** (for example `weipingchan.com`) for this repository. It puts the
  site, `robots.txt`, `llms.txt` and `sitemap.xml` at the root and gives a stable, citable URL. After
  switching, change `site` in `data/site.json`, run the build, and keep the github.io URLs
  redirecting (GitHub Pages does this automatically for a custom domain).
- Register the site in Google Search Console and Bing Webmaster Tools (verification files are in
  the repo) and submit `sitemap.xml`. Bing's index also feeds ChatGPT search.
- YouTube previews load YouTube's player before a click (muted, youtube-nocookie). Mention this in a
  privacy note if one is added.

## 6. Checklist after a change

- Every VideoObject needs `name`, `thumbnailUrl`, `uploadDate` (YouTube publish date) and `description`; the build enforces `uploadDate` (Search Console flagged its absence on 2026-12-04).

- Old URLs: `data/permanent-urls.txt` must still all resolve (the build checks it). Never change a blog slug; redirect instead of deleting.

1. `python tools/build.py` → `OK, all checks passed.` (`--check` in CI-like use).
2. View source of the changed page (not the rendered page) and find the new text.
3. Structured data: https://search.google.com/test/rich-results and https://validator.schema.org/
   (paste the page URL after deploy, or the HTML before).
4. hreflang: the EN page and its zh copy each list both URLs and canonicalize to themselves.
5. After deploy: Search Console → URL inspection → Request indexing for new posts (EN and zh URL).
