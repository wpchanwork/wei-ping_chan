# Wei-Ping Chan 詹偉平 · personal website

Live site: https://wpchanwork.github.io/wei-ping_chan/

A static, bilingual (English and 繁體中文) personal site: roles, current projects, research,
publications, collaborations, blog ("Field Notes") and talks. Design: "Spectrum Atlas"
(launched 2026-12-03). Plain HTML, CSS and JavaScript; no framework and no build step at serve
time. A small Python script (standard library only) keeps the generated parts in sync.

AI agents: read [`README_AI.md`](README_AI.md) first. Search and AI visibility: [`SEO.md`](SEO.md).

## Structure

```
index.html  about.html  projects.html  collaborators.html  blog.html   the five pages (edit these)
blog/<slug>.html                 one file per post, both languages inside (edit these)
data/talks.json                  talks shown on the home page (source of truth)
data/blog-posts.js               post registry: list order, titles, excerpts, covers, tags
data/site.json                   facts for <head>, JSON-LD, sitemap, llms.txt; retired URLs
assets/css/                      theme.css (palettes, tokens), style.css (pages), post-skin.css,
                                 blog-post.css, post-base.css, share.css (blog post engine)
assets/js/                       main.js (all pages), blog-post.js + share.js (posts)
assets/video/                    intro film (720p), silent teasers, posters, captions (WebVTT)
assets/map/                      land-dot data and licence behind the collaboration map
imgs/web/                        web-ready images (everything the pages show)
tools/build.py                   the build (run after every change)
tools/render_talks.py            static Talks cards (Python port of the main.js renderer)
tools/llms-template.md           text of llms.txt / llms-full.txt
zh/                              GENERATED 中文 copies of every page and post (do not edit)
es/*.html, home.html, colleberators.html, illustrations.html   GENERATED redirect stubs
sitemap.xml  llms.txt  llms-full.txt                           GENERATED
robots.txt  favicon.ico  apple-touch-icon.png  google*.html  BingSiteAuth.xml   hand-kept
```

Local only, never pushed (listed in `.gitignore`): `_archive/` (the previous site and all design
concepts, zipped) and `design-concepts/`. Original image files in `imgs/` (TIFF, PSD, AI) also stay
local; only `imgs/web/` is published.

## Preview locally

```bash
python -m http.server 8765        # from the repository root
```

Open http://localhost:8765/index.html (中文: http://localhost:8765/zh/index.html). Use a local
server rather than double-clicking the files: YouTube previews and caption files need http.

## Build

```bash
python tools/build.py             # rebuild generated parts, then check everything
python tools/build.py --check     # check only; exits with 1 if anything is out of date or broken
```

It regenerates the static Talks cards, the blog list and "Latest posts", every `<head>` block and
JSON-LD, the `zh/` copies, the redirect stubs, `sitemap.xml`, `llms.txt` and `llms-full.txt`, then
checks links, images, JSON-LD, the sitemap and tag balance. It prints what it wrote and ends with
`OK, all checks passed.` Running it twice in a row writes nothing the second time.

## Deploy

GitHub Pages serves the `main` branch from the repository root. Commit the source files **and** the
generated files, push to `main`, and the site updates in 1 to 3 minutes. A post's `dateModified` (JSON-LD)
and `sitemap.xml` `lastmod` equal its publish `date` until you set `updated: 'YYYY-MM-DD'` for that post in
`data/blog-posts.js`. Set `updated` only when the article content really changes (not for layout or
build changes), then run the build. Check in a private window
(Pages lets browsers cache for up to 10 minutes).

## Permanent addresses

Links people have shared must never break. `data/permanent-urls.txt` lists every address the site has
ever published (all pages, every blog post, the `zh/` copies, old Spanish and legacy pages). Lines are
never removed. If a page moves or a design changes, keep the old path or add a redirect in
`data/site.json` → `redirects`; blog post addresses (`blog/<slug>.html`, also with `?lang=zh`) never
change. `python tools/build.py` adds newly published pages to the list and fails if any listed address
no longer works.

## Palettes: Night and Day

Two palettes, chosen with the "Palette / 配色" button at the bottom left of every page:
**Night 夜間** (dark, warm brass; default) and **Day 日間** (light, warm ink and sienna). The choice
is stored on the device (`localStorage`). `?theme=day` or `?theme=night` in a URL also sets it.
Tokens live in `assets/css/theme.css` (internally `amber` = Night, `paper` = Day).

## Two languages

Every page holds both languages in its HTML (`data-lang="en"` / `data-lang="zh"`); the EN / 中文
buttons switch in place and the choice follows you through the site. For search engines each page
also exists as a static 中文 copy under `zh/` (for example `zh/index.html`,
`zh/blog/<slug>.html`) with its own title, description, canonical URL and reciprocal `hreflang`
links. The copies are generated by the build; never edit them. Spanish was dropped in this version
(the old `es/` URLs redirect to the English pages). Details: `SEO.md`.

## Where content lives

| Content | Edit |
|---|---|
| Talks | `data/talks.json` (README_AI.md, "Add a talk") |
| Blog posts | `blog/<slug>.html` + `data/blog-posts.js` (README_AI.md, "Add a blog post") |
| Publications | `index.html` (§ 4 References) + `data/site.json` "publications" |
| Projects | `projects.html` |
| Collaborators | `collaborators.html` (data arrays + map + list) |
| Roles, bio, facts used by search engines and AI assistants | the pages + `data/site.json` + `tools/llms-template.md` |
| Page titles and descriptions | `data/site.json` "pages" (posts: in the post's `<head>`) |

## History

The previous site (Tailwind design, Spanish pages, old build scripts) and every design concept are
archived locally in `_archive/` (see `_archive/MIGRATION_2026-12-03.md` for what moved where and
how to restore). They are also in the git history before the launch commit.
