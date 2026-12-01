# AI Guide: Adding a Blog Post

Read this first. It covers everything needed to add a bilingual (EN default, 中文 toggle) blog post in the existing style. Do not redesign anything; only add content.

## How the blog works

- Static site on GitHub Pages (`https://wpchanwork.github.io/wei-ping_chan/`). No build step. Tailwind 2 via CDN plus `style.css`.
- `blog-posts.js` is the **registry**. The home page (latest post card), `blog.html` (list), and every post page read it.
- Each post is one HTML file, `blog/<slug>.html`, containing **both languages**. `<html data-reading="en|zh">` plus `[data-lang="en|zh"]` attributes decide what is shown.
- All behaviour lives in shared files, so **a new post needs no new JS or CSS**:
  - `blog/blog-post.js`, `blog/blog-post.css`: article page (language switch, TOC, section numbers, animations, reading time, inline figures, "More posts")
  - `share.js`, `share.css`: share buttons (Copy link, X, LinkedIn, Facebook, Threads, LINE)
  - `holo.js`, `holo.css`: pointer tilt on cards in `blog.html` (foil and glare layers exist but are intentionally not used)

## Steps (do exactly these 4)

1. **Copy** the newest file in `blog/` to `blog/<new-slug>.html`. Slug = lowercase English title, words joined by hyphens.
2. **Edit the copy.** Change only these parts:
   - `<head>`: `<title>` (format `English Title | Wei-Ping Chan`), `description`, `canonical`, every `og:*` and `twitter:*` value (URLs and image must be absolute `https://wpchanwork.github.io/wei-ping_chan/...`), `article:published_time`.
   - Hero: both `<img class="hero-img ...">` (same `src` twice, same `object-position`); both `<h1 class="post-title" ... data-split>` (EN and 中文, keep `data-split`); both `<p class="post-excerpt">`; `<time datetime="YYYY-MM-DD">`.
   - The two `<article class="reading-card prose-post">` bodies (EN: `lang="en" data-lang="en"`, 中文: `lang="zh-Hant" data-lang="zh"`). Replace their contents using the blocks below.
   - Last script tag: `<script src="blog-post.js" data-slug="<new-slug>"></script>`.
   - Leave everything else (nav, TOC rail, share panel, author card, "next" section, footer) untouched.
3. **Register** the post at the **top** of `window.BLOG_POSTS` in `blog-posts.js` (newest first). Title and excerpt must match the hero text exactly; the 中文 browser tab title is built from this entry. Add any new tag to `BLOG_TAG_ZH`.
   ```js
   {
     slug: '<new-slug>',
     url: 'blog/<new-slug>.html',
     date: 'YYYY-MM-DD',
     cover: 'imgs/web/<image>.jpg',
     coverPosition: '50% 40%',          // focal point, same value as the hero object-position
     tags: ['Education', 'AI'],
     title:   { en: '...', zh: '...' },
     excerpt: { en: '...', zh: '...' }  // 1 to 2 sentences
   },
   ```
4. **Build and publish**: run `python tools/build.py`. It adds the post to `sitemap.xml`, `llms.txt` and `llms-full.txt`, writes its BlogPosting JSON-LD (between `<!-- seo:jsonld -->` markers in the post), and refreshes the static post list in `blog.html` and the latest-post card on the home page that AI crawlers read. Then commit everything it changed and push to `main`. GitHub Pages deploys in 1 to 3 minutes.

Generated automatically, do not hand-write: post number ("No. 002"), reading time, localized date, TOC, section numbers, "More posts" cards, the home page card, the list card, JSON-LD, sitemap entry, llms.txt entry. Never edit text between `<!-- seo:... -->` and `<!-- /seo:... -->` markers; the build overwrites it.

## Content blocks (inside each `<article>`)

| Block | Markup | Use for |
|---|---|---|
| Lead paragraph | `<p class="lead">...</p>` | First paragraph only (EN gets a drop cap) |
| Paragraph | `<p>...</p>`; inline `<strong>`, `<em>`, `<a href="..." target="_blank" rel="noopener noreferrer">` are fine | Body text |
| Section heading | `<h2 id="en-xxx">...</h2>` / `<h2 id="zh-xxx">...</h2>` | Sections. IDs must be unique and prefixed `en-` / `zh-`. Numbering and TOC are automatic. There is no `<h3>` style, so do not use `<h3>`. |
| Key sentence | `<p class="key"><strong>...</strong></p>`, or `class="key key--amber"` for variety | Standalone thesis lines. A highlighter animates in. About 1 per section. |
| Pull quote | `<div class="pull"><p>...</p></div>` | 2 to 3 memorable lines per post, plain text only |
| From / To | `<div class="contrast"><div class="contrast-item"><small>From</small>...</div><div class="contrast-arrow" aria-hidden="true">→</div><div class="contrast-item contrast-item--to"><small>To</small>...</div></div>` | Two contrasting ideas (中文 labels: 過去 / 未來) |
| Step flow | `<div class="flow" role="img" aria-label="A, then B, then C"><div class="flow-steps"><span class="flow-step"><b>01</b>A</span><span class="flow-arrow">→</span><span class="flow-step flow-step--last"><b>02</b>B</span></div><p class="flow-caption">...</p></div>` | Short sequences of 3 to 5 steps; last step gets `flow-step--last` |
| Inline photo | `<figure class="post-figure"><img src="../imgs/web/<file>.jpg" alt="..." width="W" height="H" loading="lazy"><figcaption>...</figcaption></figure>` | Photos inside the text. Same file in both articles, alt and caption translated. Frame, "Fig. / 圖" label and reveal are automatic. 1 to 3 per post. |
| Short lines | `<p>Line one.<br>Line two.</p>` | Rhythmic, list-like passages |
| Further reading | `<hr class="post-divider">`, then `<h2 id="en-reading">Further Reading</h2>` (中文 `延伸閱讀`), then `<div class="reading-list">` containing `<a class="reading-link" href="..." target="_blank" rel="noopener noreferrer"><span><span class="rl-src">Source</span><span class="rl-title">Title</span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg></a>` items | End of post |
| End mark | `<div class="end-mark" aria-hidden="true"></div>` | Always the last element in each article |

Structure rules:
- Both articles must have the **same sequence of blocks** (same number of `h2`), so the TOC matches in both languages.
- In the 中文 article, link to the 中文 version of an external page when one exists.
- Escape `&` as `&amp;` in HTML.

## Writing rules (for any text you write)

These apply to captions, alt text, excerpts, meta descriptions, labels and any other copy you create. They do **not** apply to the author's article text.

- **Avoid dashes** (`—`, `——`, `--`). Use commas, periods, colons or a new sentence instead. Example: "Nature enthusiasts excavating fossils in the field. Here, learning begins with a question in the ground." not "...in the field — learning begins...". In page titles use `|` as the separator.
- Call it a **"post" / "blog post"**, never an "essay". 中文 uses 文章.
- Keep the tone plain and personal; this is a personal site, not a journal.
- Use the author's text verbatim, except for the 中文 translation rules below. Only decide which lines become `lead`, `key`, `pull` or `h2`. If one language is missing, ask; do not translate silently.
- Captions describe only what is known. Do not invent names, places, species or affiliations. Tie the caption to the post's argument in one sentence.

## 中文 punctuation never stands alone on a line (important)

A 中文 punctuation mark (，。、；：？！「」（）…) must never start a line or sit alone on a line, anywhere on the site: titles, excerpts, body text, key lines, pull quotes, boxes, captions, cards.

- Already handled in code, keep it that way: `:lang(zh) { line-break: strict; }` in `style.css` and `blog/blog-post.css`, and `zhParts()` in `blog/blog-post.js` and `blog.html`, which glues closing marks to the character before and opening marks to the character after when a 中文 title or pull quote is split into animated spans. Any new code that splits 中文 text into spans must use the same grouping, never `Array.from(text)` alone.
- When writing short 中文 lines (titles, key lines, pull quotes, flow steps, contrast boxes), avoid ending with a lone mark after a very short phrase, and do not insert manual `<br>` right before a punctuation mark.
- Check it: on `?lang=zh`, at 375 px, 768 px and desktop width, look at the hero title, every key line and pull quote, and the boxes. No line may begin with or consist only of a punctuation mark.

## 中文 translation rules (check every post)

Applies to the **中文 article body only**, including the author's own 中文 text. Never change interface labels ("No. 001", "Blog", button text, nav) or the English article.

1. **Translate incidental English** into Chinese whenever a natural Chinese term exists.
2. **Keep in English**: proper nouns, brands, organization and product names, and established abbreviations (AI, SOS, a16z, GitHub, Horowitz Andreessen Academy), plus titles of English-language sources in Further Reading.
3. **Technical terms and industry abbreviations**: translate, then add the original in full-width parentheses on first mention, e.g. `委託研究機構（CRO）`, `自主實驗室（self-driving laboratory）`, `「硬科學」（hard science）`. Everyday words (project, mentor, portfolio) get no parentheses.: first mention `SOS基金會（Sustainability of Sustainability Foundation）`, later mentions `SOS基金會` (no space), Further Reading source label `SOS基金會`.
5. **Report**: list every term you translated in your reply so the author can review it.

Glossary (use these for consistency; extend it when new terms come up):

| English | 中文 (as written in the post) |
|---|---|
| project / projects | 專案 |
| portfolio | 作品集 |
| mentor | 導師 |
| know-how | 實務經驗 |
| proxy (for capability) | 代理指標 |
| proof of work | 實際成果 |
| lectures / tests / grades | 講課 / 考試 / 成績 |
| biotech company | 生技公司 |
| CRO | 委託研究機構（CRO） |
| self-driving laboratory | 自主實驗室（self-driving laboratory） |
| closed-loop research system | 閉環研究系統（closed-loop research system） |
| hard science / soft science | 「硬科學」（hard science）/「軟科學」（soft science） |
| Build → Buy → Partner → University | 自建 → 購買 → 合作 → 大學 |

## Images

- Put files in `imgs/web/`, JPEG, about 2000 px wide, around 500 KB or less (re-save at quality 76 to 84 if larger).
- Cover: the hero is a wide crop with the title over the **bottom-left** and dark shading on the left and bottom. Prefer photos whose subject sits on the right or in the upper half. Set `object-position` and `coverPosition` to the subject (for example `42% 30%`). The same image is used for the list and home page cards.
- People with recognizable faces: confirm with the author that publishing is OK.

## Self-check before committing

- Serve locally with `python -m http.server 8765`, then open `blog/<new-slug>.html`, the same with `?lang=zh`, `blog.html`, and `index.html#blog`.
- No console errors. The EN / 中文 toggle switches title, body and TOC. No horizontal scroll at 375 px width.
- **中文 English-word scan**: in the browser console on `?lang=zh` run `[...new Set(document.querySelector('.prose-post[data-lang=zh]').innerText.match(/[A-Za-z][A-Za-z.\-]*/g))]`. Every word left must be a proper noun, brand, abbreviation, or an original term inside （） allowed by the rules above.
- **Writing-rule scan**: no `—` / `——` in text you wrote; no "essay".
- **中文 punctuation scan**: on `?lang=zh` at 375 px and desktop width, no line starts with or consists only of a 中文 punctuation mark (see the rule above).
- After deploying, check the live site in a **private / incognito window**. GitHub Pages lets browsers cache pages for up to 10 minutes, so a normal window may still show the old version.
