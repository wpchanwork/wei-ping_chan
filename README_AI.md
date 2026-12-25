# README for AI agents (binding rules)

Read this whole file before changing anything in this repository. It is the single guide for
adding talks, blog posts, publications, projects, collaborators and videos, and for the writing,
colour, image and video rules. Humans: see `README.md`. Search details: `SEO.md`.

## 0. Ground rules

1. **Facts only.** Use only facts from Ping (the site owner), from this repository, or from the
   linked source. Never invent numbers, dates, names, places, species, affiliations, quotes or
   captions. If a fact is missing, leave the field out and ask.
2. **Edit sources, never generated output.** Never hand-edit `zh/`, the redirect stubs
   (`es/*.html`, `home.html`, `main.html`, `splash.html`, `colleberators.html`, `illustrations.html`), `sitemap.xml`,
   `llms.txt`, `llms-full.txt`, or anything between `<!-- build:NAME -->` and
   `<!-- /build:NAME -->`. The build overwrites them.
3. **Always finish with** `python tools/build.py`. It must end with `OK, all checks passed.`
   Then run the self-check in section 7.
4. **Never lose files.** Do not delete; if something must go, move it into `_archive/` (gitignored)
   and say so. Do not touch `.git/`. Do not commit or push unless Ping asks.
   In a sandbox that cannot delete files (e.g. Cowork), plain `git status` leaves a stale
   `.git/index.lock` that blocks Ping's next commit: use `git --no-optional-locks status` /
   `git --no-optional-locks diff` only, and never run git commands that write to `.git/`.
5. Standard library Python only; no frameworks, no npm, no external JS libraries.
6. **Old addresses must keep working, forever.** Every URL this site has ever published (pages,
   blog posts, `zh/` copies, old Spanish and legacy pages) is listed in `data/permanent-urls.txt`.
   Never remove a line from it. You may never rename, move or delete a published page or blog post
   without keeping its old address alive: either keep the file at the same path, or add
   `"old/path.html": "new/path.html"` to `redirects` in `data/site.json` (the build writes a redirect
   stub). Blog post slugs (`blog/<slug>.html`) never change, even if the title changes. Query
   strings that were shared (`?lang=zh`, `?theme=`) must keep working. A redesign must keep all of
   these paths. The build adds new pages to the list automatically and fails if any listed URL
   no longer resolves.

## 1. Add a talk

Source of truth: `data/talks.json` (a JSON array). The build copies it into `index.html` and
writes the static cards; `assets/js/main.js` renders the same cards in the browser.
**Order:** cards are sorted newest first by `date` automatically; add new talks at the top of the
file anyway.

### Fields

| Field | Required | Value |
|---|---|---|
| `id` | yes | Anchor and JSON-LD id: `talk-<short-name>-<year>`, lowercase, hyphens. Unique. |
| `title` | yes | `{"en": "...", "zh": "..."}`. Put `U+200B` break marks in long 中文 titles (section 6). |
| `original` | no | `"zh"` when the talk was given under its 中文 title: the EN card then shows the 中文 original under the English title. |
| `event` | yes | `{"en","zh"}` or one string used for both. Host, series, venue. Use `·` or `｜` as separators, never a dash. |
| `eventLink` | no | URL, or `{"en","zh"}` when the event page differs by language. Adds "Event page ↗". |
| `date` | yes | `YYYY-MM-DD` (or `YYYY-MM` if the day is unknown). |
| `time` | no | `"14:00–16:00"`; adds the weekday and time to the date line (needs a full date). |
| `sessions` | no | `[{"date": "YYYY-MM-DD", "time": "18:30–21:00", "place": {"en","zh"}}]`, one line per session. |
| `tag` | no | `"team"`, `"public"` or `"invited"` (Team Talk / Public Talk / Invited Talk). Only if Ping says so. |
| `lang` | yes | Spoken language: `"en"` (English), `"zh"` (Mandarin), `"mix"` (Mandarin and English, mixed), or an array such as `["zh","en"]`. |
| `speakers` | no | `["Name", "Wei-Ping Chan"]` for shared talks; "Wei-Ping Chan" is bolded and shown as 詹偉平 in 中文. `speakersAffil`: `{"en","zh"}`. |
| `video` | no | YouTube URL (`https://youtu.be/<11-char id>`). Gives the mini video tile (silent preview, "Play" with sound, "Watch on YouTube ↗") and the "Recording" chip. Without it the card says "No recording". |
| `videoUploadDate` | yes if `video` | `YYYY-MM-DD`, the date the video was **published on YouTube** (not the talk date). Google Search requires `uploadDate` for VideoObject; the build fails without it. |
| `videoTitle` | no | The exact YouTube title when the recording is more than this talk (for example a whole event). Used in JSON-LD only. |
| `clips` | no | `[{"id": "<URL>", "label": {"en","zh"}}]`, extra plain text links. |
| `poster` | no | `imgs/web/talk-<name>-<year>-poster.jpg`. Lead image of the card. With `posterWh: [w, h]` (pixels), `posterAlt: {"en","zh"}`, optional `posterRatio: "16 / 9"`. Adds the "Poster" chip. |
| `slide` | no | Used as the lead image when there is no poster: `{"src", "wh": [w,h], "alt": {"en","zh"}}` (photo of the title slide). |
| `eventShot` | no | Lead image when there is neither poster nor slide: screenshot of the event page, `{"src", "wh", "alt": {"en","zh"}}`. Adds the "Event page" chip. Never call it a poster. |
| `photos` | no | `[{"src", "wh": [w,h], "cap": {"en","zh"}, "alt": {"en","zh"}}]`. Footer thumbnails (2× zoom in place). Captions: `"<Place> | <year> (n of N)"` / `「<地點>｜<年>（n/N）」`. Adds "Photos N". |

Lead image order (automatic): `poster` → `slide` → `eventShot` → first photo → "No poster" box.
Chips are derived, never typed: Recording or No recording, Poster, Event page, Photos N.

Example (Ecotone Vol. 01, whole-event recording; Ping's talk is Talk 2 in it):

```json
{
 "id": "talk-ecotone-2026",
 "title": {"en": "Repeating a 50-Year-Old Experiment: ...", "zh": "再現 50 年前的實驗，​夜間光源​對蛾類​趨光性的影響"},
 "event": {"en": "Ecotone 兼容並續 Vol. 01 · ... · Talk 2", "zh": "Ecotone｜兼容並續 Vol. 01・...・第 2 講"},
 "eventLink": {"en": "https://.../en/events/...", "zh": "https://.../events/..."},
 "date": "2026-11-16",
 "sessions": [{"date": "2026-11-16", "time": "18:30–21:00", "place": {"en": "NTU Gongguan campus", "zh": "臺大公館校區"}}],
 "lang": "mix",
 "video": "https://youtu.be/Efm3Bb0Nysc",
 "videoUploadDate": "2026-12-02",
 "eventShot": {"src": "imgs/web/ecotone-vol01-en.jpg", "wh": [1440, 900], "alt": {"en": "...", "zh": "..."}},
 "photos": [{"src": "imgs/web/talk-ecotone-2026-1.jpg", "wh": [1600, 1066], "cap": {"en": "...", "zh": "..."}, "alt": {"en": "...", "zh": "..."}}]
}
```

### Images for talks
- Put files in `imgs/web/`, named `talk-<name>-<year>-poster.jpg`, `talk-<name>-<year>-1.jpg`, `-2.jpg`, ...,
  `talk-<name>-<year>-title.jpg` (slide). JPEG, long side 1200 to 1600 px, about 250 KB or less
  (re-save at quality 76 to 84). Give the real pixel size in `wh` / `posterWh`.
- Alt text describes only what is visible and known. Photos with recognizable people: Ping confirms.
- Subtitles for a YouTube recording go to YouTube (YouTube Studio), not to this site.

### Then
Run `python tools/build.py`. Files that change: `data/talks.json` (yours), `index.html` (talk data,
static cards, Event JSON-LD), `zh/index.html`, `sitemap.xml` (lastmod), `llms.txt`, `llms-full.txt`.
If you add a field the Python port does not know, the build stops: add it to `assets/js/main.js`
(`renderTalk`) **and** `tools/render_talks.py` in the same way.

## 2. Add a blog post

A post is one HTML file with both languages: `blog/<slug>.html`. Slug = lowercase English title,
words joined by hyphens. Keep the same URL forever.

### Steps (do exactly these)
1. **Copy** the newest post in `blog/` to `blog/<new-slug>.html`.
2. **Edit the copy, only these parts:**
   - `<head>`: `<title>` (`English Title | Wei-Ping Chan`), `<meta name="description">` (1 to 2
     sentences, ends with "A blog post by Wei-Ping Chan."), `<link rel="canonical">`, every `og:*`
     and `twitter:*` value (absolute URLs `https://wpchanwork.github.io/wei-ping_chan/...`),
     `article:published_time`, `article:author` (one per author).
   - Hero: `data-ch` on `<header class="essay-hero">` (a number 1 to 11, the card colour; use the
     registry's `mark`), both `<img class="hero-img ...">` (same `src` twice, same
     `object-position`), both `<h1 class="post-title" ... data-split>` (EN and 中文), both
     `<p class="post-excerpt">`, the byline (`<time datetime="YYYY-MM-DD">` **and** its visible
     text, for example `December 15, 2026`, which the build does not rewrite and crawlers without
     JavaScript see; names).
   - The two `<article class="reading-card prose-post">` bodies (EN `lang="en" data-lang="en"`,
     中文 `lang="zh-Hant" data-lang="zh"`), using the blocks in section 2.1.
   - The script tag near the end: `<script src="../assets/js/blog-post.js?v=5" data-slug="<new-slug>"></script>`.
   - Leave everything else alone (header, TOC rail, share panel, author card, "More posts",
     footer, palette picker, build markers).
3. **Register** the post at the **top** of `window.BLOG_POSTS` in `data/blog-posts.js`:
   ```js
   {
     slug: '<new-slug>',
     url: 'blog/<new-slug>.html',
     date: 'YYYY-MM-DD',
     cover: 'imgs/web/<cover>.jpg',
     coverPosition: '50% 40%',        // focal point, same as the hero object-position
     mark: 4,                         // 1 to 11, card colour; same as the hero data-ch
     tags: ['AI', 'Education'],       // every tag needs a 中文 label in BLOG_TAG_ZH
     title:   { en: '...', zh: '...' },   // exactly the hero text; 中文 may contain ​ break marks
     excerpt: { en: '...', zh: '...' }    // the hero excerpt text, plain (drop any <strong> emphasis)
     // optional: coauthors: [{ name: 'Name', nameZh: '中文名' }], updated: 'YYYY-MM-DD'
   },
   ```
4. **Build:** `python tools/build.py`. Files that change: your post (hreflang block, JSON-LD,
   static "More posts", head script), the other posts ("More posts"), `blog.html` (list, tag
   chips, count), `index.html` (Latest posts), `zh/blog/<slug>.html` (new), the other `zh/`
   copies, `sitemap.xml`, `llms.txt`, `llms-full.txt`.
   The 中文 copy's `<title>`, meta description, `og:*` and `twitter:*` come from the registry's
   `title.zh` and `excerpt.zh` (the build check fails if a description is shorter than 20 characters).
   `dateModified` in JSON-LD and the sitemap `lastmod` equal the publish `date` unless you set `updated: 'YYYY-MM-DD'`. Set `updated` only for real content edits, never for layout or build changes.

Generated, never hand-written: post number, reading time, localized date, TOC, section numbers,
"More posts", list and home cards, JSON-LD, the 中文 copy, sitemap and llms entries.

### 2.1 Content blocks (inside each `<article>`)

| Block | Markup | Use |
|---|---|---|
| Lead | `<p class="lead">...</p>` | first paragraph only |
| Paragraph | `<p>...</p>`; inline `<strong>`, `<em>`, `<a href="..." target="_blank" rel="noopener noreferrer">` | body |
| Section heading | `<h2 id="en-xxx">` / `<h2 id="zh-xxx">` | unique ids, prefixed `en-` / `zh-`; no `<h3>` |
| Key line | `<p class="key"><strong>...</strong></p>` (or `key key--amber`) | about one per section |
| Pull quote | `<div class="pull"><p>...</p></div>` | 2 to 3 per post, plain text |
| From / To | `<div class="contrast"><div class="contrast-item"><small>From</small>...</div><div class="contrast-arrow" aria-hidden="true">→</div><div class="contrast-item contrast-item--to"><small>To</small>...</div></div>` | 中文 labels 過去 / 未來 |
| Step flow | `<div class="flow" role="img" aria-label="A, then B, then C"><div class="flow-steps"><span class="flow-step"><b>01</b>A</span><span class="flow-arrow">→</span><span class="flow-step flow-step--last"><b>02</b>B</span></div><p class="flow-caption">...</p></div>` | 3 to 5 steps |
| Figure | `<figure class="post-figure"><img src="../imgs/web/<file>.jpg" alt="..." width="W" height="H" loading="lazy"><figcaption>...</figcaption></figure>` | 1 to 3 per post; same file in both languages |
| Short lines | `<p>Line one.<br>Line two.</p>` | list-like passages |
| Further reading | `<hr class="post-divider">`, `<h2 id="en-reading">Further Reading</h2>` (中文 `延伸閱讀`), `<div class="reading-list">` with `<a class="reading-link" href="..." target="_blank" rel="noopener noreferrer"><span><span class="rl-src">Source</span><span class="rl-title">Title</span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg></a>` | end of post |
| End mark | `<div class="end-mark" aria-hidden="true"></div>` | always last in each article |

Both articles must have the same block sequence (same number of `h2`) so the TOC matches. In the
中文 article link to the 中文 version of an external page when one exists. Escape `&` as `&amp;`.

### 2.2 Post images
`imgs/web/`, JPEG, about 2000 px wide, about 500 KB or less. Cover: title sits bottom left over dark
shading, so prefer subjects on the right or upper half; set `object-position` / `coverPosition`
to the subject. Recognizable people: confirm with Ping.

### 2.3 中文 translation rules (中文 article body only)
Apply to the 中文 article, including Ping's own 中文 text. Never change interface labels or the
English article.
1. Translate incidental English into Chinese whenever a natural Chinese term exists.
2. Keep in English: proper nouns, brands, organization and product names, established
   abbreviations (AI, SOS, a16z, GitHub, Horowitz Andreessen Academy), and titles of
   English-language sources in Further Reading.
3. Technical terms and industry abbreviations: translate, then add the original in full-width
   parentheses on first mention: `委託研究機構（CRO）`, `自主實驗室（self-driving laboratory）`,
   `「硬科學」（hard science）`. Everyday words (project, mentor, portfolio) get no parentheses.
4. SOS: first mention `SOS基金會（Sustainability of Sustainability Foundation）`, later `SOS基金會`
   (no space); Further Reading source label `SOS基金會`.
5. Report every term you translated in your reply so Ping can review it.

Glossary: project 專案 · portfolio 作品集 · mentor 導師 · know-how 實務經驗 · proxy (for capability)
代理指標 · proof of work 實際成果 · lectures / tests / grades 講課 / 考試 / 成績 · biotech company 生技公司 ·
CRO 委託研究機構（CRO） · self-driving laboratory 自主實驗室（self-driving laboratory） · closed-loop
research system 閉環研究系統（closed-loop research system） · hard / soft science 「硬科學」（hard
science）/「軟科學」（soft science） · Build → Buy → Partner → University 自建 → 購買 → 合作 → 大學.
Extend the glossary here when new terms come up.

## 3. Other content

### 3.1 Publication
1. `index.html`, § 4 References: copy one `<li class="pub reveal" id="ref-N">` block, keep the
   numbering `[1]`… in order (newest first) and renumber `id="ref-N"` and every cite that links to
   `#ref-N` (stats strip, research plates, `collaborators.html` "By publication").
2. `data/site.json` → `publications`: add `{n, year, title, authors, journal, citation, url}`
   (DOI URL when there is one). This feeds the ScholarlyArticle JSON-LD and `llms.txt`.
3. If the paper changes a number on the site, update it everywhere it appears and in
   `tools/llms-template.md`. Build.

### 3.2 Project (`projects.html`)
Copy an `<article class="pj ...">` card in the right section (§ 1 Ventures, § 2 Earlier ventures,
§ 3 to § 6 research areas), update image (`imgs/web/`, real `width`/`height`, `alt` +
`data-alt-zh`), `Pl.` number, meta line (place · years, EN + 中文), title, description and tags in
both languages. Update the counts in the hero ("N ventures · N research projects · N plates") and
the home "All projects N →" pill in `index.html`. Logos use `pj-media--logo`, tall or very wide
figures `pj-media--contain`, photos `pj-media--cover`. SEM may be mentioned for BioMuse-X only.
Current projects on the home page (§ 2) are hand-written tiles in `index.html`; copy an
`<article class="pg ...">` tile there. Build.

### 3.3 Collaborator (`collaborators.html`)
The page holds the data (`window.WPC_COLLAB`: `FIELDS`, `COLLAB`, `PHOTOS`) and static markup made
from it (map nodes, arcs, the keyboard list, counts). The build does not regenerate the map yet, so
a new collaborator needs: (1) a new entry at the end of `COLLAB` (copy an existing one: name,
中文 name, field, institution, location `{en, zh}`, `lat`, `lng`, publications); (2) a node
`<g class="node" data-i="<index>" ...>` in `#nodes` and, for non-Cambridge sites, an arc in
`#arcs`, with x/y from the Natural Earth I projection (formula and constants in
`assets/map/README.md`; the generator that produced the page is archived at
`_archive/design-concepts.OUTDATED-2026-12-03/f-spectrum-atlas/assets/build/fbuild_collab.py`, and
inside `_archive/design-concepts_2026-12-03.zip` at `design-concepts/f-spectrum-atlas/assets/build/`;
local only, not in a fresh clone);
(3) a list row `<li><button class="c-row" data-i="<index>" ...>` in the field group; (4) the counts
(collaborators, countries, fields) in the hero, the SVG `<title>` and `index.html` § 5. If this
becomes frequent, port `fbuild_collab.py` into `tools/` first.
Field photos for the marquee: add `{caption: {en, zh}, photoId: "<file name without .jpg>"}` to
`PHOTOS` in **both** `collaborators.html` and `index.html`, image at `imgs/web/<photoId>.jpg`.

### 3.4 Video
- Talk recordings: `video` in `data/talks.json` (section 1).
- Home-page films use the shared video component `.vf` (see `index.html`, `#film` and the
  When Green Meets Blue tile): YouTube id in `data-yt`; optional self-hosted silent teaser
  (`<video class="vf-teaser" data-src="assets/video/<name>-teaser.mp4" ...>`, 6 to 12 s, 960×540,
  H.264, no audio, ≤ 2 MB) and poster (`assets/video/<name>-poster.jpg`, 1280×720 to 1600×900,
  ≤ 250 KB). Self-hosted full films: 720p H.264 + AAC, `+faststart`, ≤ 10 MB, captions as WebVTT
  (`<name>.en.vtt`, `<name>.zh-Hant.vtt`); HD stays on YouTube.
- Add the video to `data/site.json` → `videos` (VideoObject JSON-LD; `uploadDate` = the YouTube publish date `YYYY-MM-DD` is required, the build fails without it) and, if it matters for AI
  assistants, to `tools/llms-template.md`. Build.

### 3.x Paper pages (`research/<slug>.html`), publication list and project film cards

- All text is in `data/papers.json` (one entry per paper, EN and 中文; `~` in 中文 = line-break mark). `tools/render_papers.py` renders the
  paper pages, the publication list on the home page and the film cards on `projects.html`. Never edit the output.
- Media: `assets/research/<slug>/` with `poster.jpg` (1280×720), `teaser.mp4` (8 s, silent), `audio.mp3`, `comic-1.jpg` ...,
  `infographic.jpg`, `infographic-sm.jpg`. The full film stays on YouTube: put its id in `yt` and the publish date in `ytDate`, then build.
  Until then the page says the film is coming; on localhost it plays from `_archive/`.
- Preprints carry `"preprint": true`. Slugs never change.
- The publication leads: the main heading of a paper page, list entry or link is always the published title, with journal, year and
  peer-review status. Film, comic, infographic, audio and quiz are supporting material; film names are never headings.

## 4. Writing rules (any text you write: copy, captions, alt, meta, data)

- **No dashes** `—`, `——`, `--` in text you write. Use commas, colons, periods or a new sentence;
  in titles use `|` (EN) or `｜` (中文). Date and time ranges: "2026 to 2027", `14:00–16:00` is fine.
- Plain, personal tone. Blog entries are "posts" (中文 文章), never "essays".
- Traditional Chinese with Taiwan usage (臺灣/台灣 as in the source, 資料 not 數據, 影片 not 視頻,
  軟體, 網站, 專案).
- Titles, exactly: **Founder & CEO, BioNarr** (BioNarr 創辦人暨執行長); **Co-founder, SOS Foundation**
  (SOS基金會 共同創辦人), except the home hero role list (top of `index.html`), which says
  **Co-founder, Sustainability of Sustainability Foundation (SOS Foundation)** (Ping, 2026-12-04); linked to https://www.sos-network.org/ (new tab,
  `rel="noopener noreferrer"`), described as a **501(c)(3) public charity** (501(c)(3) 公益慈善組織);
  **Associate, Department of Organismic and Evolutionary Biology (OEB), Harvard University**
  (哈佛大學有機體與演化生物學系（OEB）研究專員). Never write "former" about Harvard.
- Never mention SEM, scanning electron microscopy or 3D SEM, except in the BioMuse-X project.
- Numbers as on the site: 18,000+ specimens (as of 2026), 11 wavelength channels, 12,000+ mountain
  grid cells (Nature 2024), 1967 records revisited nearly 60 years later (Proc. R. Soc. B 2025),
  12,000+ Lepidoptera wing shapes, 15+ years, collaborators in 8 countries. Science 2016 pages
  1437–1439. Never use 17,000, 1427, "6+ countries" or "50+ years".

## 5. Design rules

- **Colour rule:** only the research figures in home § 3 "What I build & discover" (`#work`) are
  shown in one warm tone, with original colours on hover, focus or the "Original colours" button.
  Every other image on every page is always in original colour. Do not add tone filters elsewhere.
- **Image zoom rule:** no full-page lightbox anywhere. Talk images zoom 2× in place (hover, focus,
  tap; Esc returns). No image opens a new tab or an overlay.
- **Video rule:** videos play silently as a preview while on screen (at most 2 YouTube previews at
  once, 1 on phones; none with reduced motion or Save-Data) and play with sound only after a click.
  YouTube embeds use youtube-nocookie. The intro film has captions in both languages.
- **Palettes:** Night (default) and Day. New colours go into tokens in `assets/css/theme.css`; check
  WCAG AA (4.5:1 for text) in both palettes.
- **Motion:** transform / opacity only, paused off screen, static under `prefers-reduced-motion`.
- **Accessibility:** every image has `alt` (EN) and `data-alt-zh` (中文) when they differ; visible
  focus; buttons are `<button>`; language buttons keep `aria-pressed`.

## 6. 中文 line breaks: punctuation never starts a line

A 中文 punctuation mark (，。、；：？！」』）》…) must never start a line or sit alone on a line,
and an opening mark (「『（《) must never end a line. Do not fix it by dragging a character down.
- Short display text (titles, headings, key lines, quotes, captions, cards): CSS uses
  `word-break: keep-all` + `text-wrap: balance`, so a line breaks only after punctuation or at a
  hand-placed break mark. Put `U+200B` (`&#8203;` in HTML, `​` in JSON/JS) at sensible breaks
  inside long phrases, between words, never inside one: `當成功成為限制：從台積電看&#8203;產業成功的悖論&#8203;與全球機會`.
  No stretch longer than about 10 characters without punctuation or a break mark.
- Never put a break mark right before a closing mark or right after an opening mark; put it
  before the opening mark: `人才價值的&#8203;「平面化」`.
- Use a no-break space inside units and after the first word in brackets when a space follows:
  `約&nbsp;12.5&nbsp;萬美元`, `「AI&nbsp;有一天…」`, `（Jacob&nbsp;Coxon）`.
- Body text uses `line-break: strict` + `text-wrap: pretty`. If a paragraph ends with a one-character
  line, reword slightly.
- Any code that splits 中文 into spans must use `zhGroups()` from `assets/js/blog-post.js`.
- The build strips break marks from `llms*.txt` and JSON-LD.

## 7. Self-check before you report

1. `python tools/build.py` ends with `OK, all checks passed.`; a second run writes 0 files.
2. `python -m http.server 8765` and open, at 375, 768 and 1440 px wide, in **both palettes**
   (`?theme=day`) and **both languages** (EN pages, `?lang=zh`, and the `zh/` copies): every page
   you touched, `index.html#talks` for talks, `blog.html` and the post for posts.
3. No console errors from our code, no 404s, no horizontal scroll at 375 px, images load.
4. 中文 line-break scan on `?lang=zh` / `zh/` at 375 and desktop: no line starts with closing
   punctuation, no line ends with an opening mark.
5. 中文 English-word scan in a post (browser console on `?lang=zh`):
   `[...new Set(document.querySelector('.prose-post[data-lang=zh]').innerText.match(/[A-Za-z][A-Za-z.\-]*/g))]`
   Only proper nouns, brands, abbreviations or originals in （） may remain.
6. grep your text for `—`, "essay", "former", "SEM" (outside BioMuse-X).
7. Report: files changed, terms translated, open questions for Ping.
