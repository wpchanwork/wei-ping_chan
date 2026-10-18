"""Search / AI-crawler support files, built from data that already exists.

    python tools/build.py          (runs this, then build_i18n.py)

AI crawlers (GPTBot, ClaudeBot, PerplexityBot, ...) read the raw HTML and do
not run JavaScript, so anything the pages render from JS data is copied here
into static HTML. Sources of truth:
  - Talks:        the VIDEOS array in index.html
  - Blog posts:   window.BLOG_POSTS in blog-posts.js, plus each blog/<slug>.html
  - Publications: the ScholarlyArticle entries in index.html's JSON-LD
  - Profile text: tools/llms-template.md

It writes (only between <!-- seo:NAME --> ... <!-- /seo:NAME --> markers, or
whole generated files):
  index.html       static Talks list and latest-post card
  blog.html        static post list and Blog JSON-LD
  blog/<slug>.html BlogPosting JSON-LD
  sitemap.xml      blog entries (site-page entries belong to build_i18n.py)
  llms.txt, llms-full.txt
Standard library only.
"""
import datetime
import html
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
import build_i18n  # noqa: E402  (outside_scripts, strip_other_languages, faq_items)

SITE = 'https://wpchanwork.github.io/wei-ping_chan/'
PERSON = SITE + '#person'
BLOG_ID = SITE + 'blog.html#blog'
LANGS3 = ('en', 'zh', 'es')
MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
             'September', 'October', 'November', 'December']
MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
             'septiembre', 'octubre', 'noviembre', 'diciembre']


# ---------------------------------------------------------------- JS literals
class JSLiteral:
    """Parse a JavaScript object/array literal (unquoted keys, '...' strings,
    trailing commas, // and /* */ comments) into Python values."""

    def __init__(self, s, i=0):
        self.s, self.i = s, i

    def ws(self):
        s = self.s
        while self.i < len(s):
            if s[self.i].isspace():
                self.i += 1
            elif s.startswith('//', self.i):
                self.i = s.index('\n', self.i)
            elif s.startswith('/*', self.i):
                self.i = s.index('*/', self.i) + 2
            else:
                break

    def value(self):
        self.ws()
        ch = self.s[self.i]
        if ch == '{':
            return self.obj()
        if ch == '[':
            return self.arr()
        if ch in '\'"`':
            return self.string()
        m = re.compile(r'-?\d+(\.\d+)?|true|false|null').match(self.s, self.i)
        if not m:
            raise ValueError(f'unexpected {self.s[self.i:self.i + 30]!r}')
        self.i = m.end()
        tok = m.group(0)
        if tok in ('true', 'false', 'null'):
            return {'true': True, 'false': False, 'null': None}[tok]
        return float(tok) if '.' in tok else int(tok)

    def string(self):
        q, out = self.s[self.i], []
        self.i += 1
        esc = {'n': '\n', 't': '\t', 'r': '\r', 'b': '\b', 'f': '\f', 'v': '\v', '0': '\0'}
        while self.s[self.i] != q:
            ch = self.s[self.i]
            if ch == '\\':
                nxt = self.s[self.i + 1]
                if nxt == 'u':
                    out.append(chr(int(self.s[self.i + 2:self.i + 6], 16)))
                    self.i += 6
                    continue
                out.append(esc.get(nxt, nxt))
                self.i += 2
                continue
            out.append(ch)
            self.i += 1
        self.i += 1
        return ''.join(out)

    def key(self):
        self.ws()
        if self.s[self.i] in '\'"':
            return self.string()
        m = re.compile(r'[A-Za-z_$][\w$]*').match(self.s, self.i)
        self.i = m.end()
        return m.group(0)

    def obj(self):
        self.i += 1
        out = {}
        while True:
            self.ws()
            if self.s[self.i] == '}':
                self.i += 1
                return out
            k = self.key()
            self.ws()
            assert self.s[self.i] == ':', self.s[self.i:self.i + 30]
            self.i += 1
            out[k] = self.value()
            self.ws()
            if self.s[self.i] == ',':
                self.i += 1

    def arr(self):
        self.i += 1
        out = []
        while True:
            self.ws()
            if self.s[self.i] == ']':
                self.i += 1
                return out
            out.append(self.value())
            self.ws()
            if self.s[self.i] == ',':
                self.i += 1


def js_value_after(src, marker):
    i = src.index(marker) + len(marker)
    return JSLiteral(src, i).value()


# ---------------------------------------------------------------- helpers
def esc(t):
    return html.escape(str(t), quote=True)


def pick(v, lang):
    if isinstance(v, dict):
        return v.get(lang) or v.get('en') or ''
    return v or ''


def spans(v, langs=LANGS3):
    """Plain text, or one <span data-lang> per language when the values differ."""
    if not isinstance(v, dict):
        return esc(v)
    vals = [pick(v, l) for l in langs]
    if len(set(vals)) == 1:
        return esc(vals[0])
    return ''.join(f'<span data-lang="{l}">{esc(x)}</span>' for l, x in zip(langs, vals))


def fmt_date(d, lang):
    parts = [int(x) for x in str(d).split('-')]
    y, m = parts[0], parts[1] if len(parts) > 1 else None
    day = parts[2] if len(parts) > 2 else None
    if lang == 'zh':
        return f'{y} 年' + (f' {m} 月' if m else '') + (f' {day} 日' if day else '')
    if lang == 'es':
        if not m:
            return str(y)
        return (f'{day} de ' if day else '') + f'{MONTHS_ES[m - 1]} de {y}'
    if not m:
        return str(y)
    return f'{MONTHS_EN[m - 1]} {day}, {y}' if day else f'{MONTHS_EN[m - 1]} {y}'


def fill(s, name, content):
    """Replace what sits between <!-- seo:name ... --> and <!-- /seo:name -->."""
    pat = re.compile(r'(<!-- seo:' + name + r'\b[^>]*-->)(.*?)(\n?([ \t]*)<!-- /seo:' + name + ' -->)', re.S)
    m = pat.search(s)
    if not m:
        sys.exit(f'missing <!-- seo:{name} --> marker')
    indent = m.group(4)
    body = '\n'.join(indent + line if line else line for line in content.split('\n'))
    return s[:m.start(2)] + '\n' + body + s[m.start(3):]


def jsonld_script(obj, indent='  '):
    txt = json.dumps(obj, ensure_ascii=False, indent=2).replace('</', '<\\/')
    txt = '\n'.join(indent + line for line in txt.split('\n'))
    return f'{indent}<script type="application/ld+json">\n{txt}\n{indent}</script>'


def text_of(fragment):
    t = re.sub(r'<br\s*/?>', '\n', fragment)
    t = html.unescape(re.sub(r'<[^>]+>', '', t))
    return '\n'.join(re.sub(r'[ \t\r]+', ' ', line).strip() for line in t.split('\n')).strip()


def git_date(path):
    try:
        out = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', str(path)], cwd=ROOT,
                             capture_output=True, text=True, timeout=20).stdout.strip()
        return out or None
    except (OSError, subprocess.SubprocessError):
        return None


def read(p):
    return (ROOT / p).read_text(encoding='utf-8')


def write(p, s):
    path = ROOT / p
    old = path.read_text(encoding='utf-8') if path.exists() else None
    if old != s:
        path.write_text(s, encoding='utf-8', newline='\n')
        print('wrote', p)


# ---------------------------------------------------------------- data
def load_posts():
    posts = js_value_after(read('blog-posts.js'), 'window.BLOG_POSTS =')
    for p in posts:
        src = read(p['url'])
        m = re.search(r'<article class="reading-card prose-post" lang="en"[^>]*>(.*?)</article>', src, re.S)
        p['body_html'] = m.group(1) if m else ''
        p['modified'] = max(p['date'], git_date(ROOT / p['url']) or p['date'])
        p['abs_url'] = SITE + p['url']
        p['abs_cover'] = SITE + p['cover']
    return posts


def load_talks():
    return js_value_after(read('index.html'), 'const VIDEOS=')


def load_publications():
    m = re.search(r'<script type="application/ld\+json" id="site-jsonld">(.*?)</script>', read('index.html'), re.S)
    graph = json.loads(m.group(1))['@graph']
    return [n for n in graph if n.get('@type') == 'ScholarlyArticle']


def article_markdown(body_html):
    """The English article as plain Markdown-ish text for llms-full.txt."""
    s = re.sub(r'<svg.*?</svg>', '', body_html, flags=re.S)
    # Step flows become one line: "A → B → C" (step numbers dropped)
    s = re.sub(r'(<span class="flow-step[^"]*">)<b>\d+</b>', r'\1', s)
    s = re.sub(r'<div class="flow-steps">(.*?)</div>',
               lambda m: '<p>' + ' → '.join(text_of(x) for x in re.findall(r'<span class="flow-step[^"]*">(.*?)</span>', m.group(1), re.S)) + '</p>',
               s, flags=re.S)
    s = re.sub(r'<div class="contrast-item[^"]*">(.*?)</div>', r'<p>\1</p>', s, flags=re.S)
    s = re.sub(r'<small>(.*?)</small>', r'\1: ', s, flags=re.S)
    s = re.sub(r'<a class="reading-link" href="([^"]+)"[^>]*>\s*<span><span class="rl-src">(.*?)</span><span class="rl-title">(.*?)</span></span>\s*</a>',
               r'<li>\3 (\2): \1</li>', s, flags=re.S)
    out = []
    for m in re.finditer(r'<(h2|p|figcaption|li)\b[^>]*>(.*?)</\1>', s, re.S):
        tag, txt = m.group(1), text_of(m.group(2))
        if not txt:
            continue
        out.append(('#### ' if tag == 'h2' else 'Figure: ' if tag == 'figcaption' else '- ' if tag == 'li' else '') + txt)
    return '\n\n'.join(out)


# ---------------------------------------------------------------- renderers
def talks_static(talks):
    items = []
    for v in talks:
        url = v['id'] if str(v['id']).startswith('http') else f'https://youtu.be/{v["id"]}'
        date = {l: fmt_date(v['date'], l) for l in LANGS3}
        speakers = ', '.join(v.get('speakers', []))
        items.append(
            '<article class="card seo-static">\n'
            f'  <h3><a href="{esc(url)}" class="link-teal">{spans(v["title"])}</a></h3>\n'
            f'  <p>{spans(v.get("event", ""))} · {spans(date)}</p>\n'
            + (f'  <p>{esc(speakers)}</p>\n' if speakers else '') +
            '</article>')
    return '\n'.join(items)


def blog_latest_static(p):
    title = {'en': p['title']['en'], 'zh': p['title'].get('zh') or p['title']['en'], 'es': p['title']['en']}
    excerpt = {'en': p['excerpt']['en'], 'zh': p['excerpt'].get('zh') or p['excerpt']['en'], 'es': p['excerpt']['en']}
    date = {l: fmt_date(p['date'], l) for l in LANGS3}
    return (f'<a class="card seo-static" href="{esc(p["url"])}">\n'
            f'  <h3>{spans(title)}</h3>\n'
            f'  <p><time datetime="{p["date"]}">{spans(date)}</time></p>\n'
            f'  <p>{spans(excerpt)}</p>\n'
            '</a>')


def blog_list_static(posts):
    items = []
    for p in posts:
        langs = ('en', 'zh')
        date = {l: fmt_date(p['date'], l) for l in langs}
        items.append(
            '<article class="seo-static">\n'
            f'  <h2><a href="{esc(p["url"])}">{spans(p["title"], langs)}</a></h2>\n'
            f'  <p><time datetime="{p["date"]}">{spans(date, langs)}</time></p>\n'
            f'  <p>{spans(p["excerpt"], langs)}</p>\n'
            '</article>')
    return '\n'.join(items)


def post_jsonld(p):
    words = len(re.findall(r"[A-Za-z0-9'’-]+", text_of(p['body_html'])))
    obj = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        '@id': p['abs_url'] + '#post',
        'mainEntityOfPage': p['abs_url'],
        'url': p['abs_url'],
        'headline': p['title']['en'],
        'alternativeHeadline': p['title'].get('zh', ''),
        'description': p['excerpt']['en'],
        'image': p['abs_cover'],
        'datePublished': p['date'],
        'dateModified': p['modified'],
        'inLanguage': ['en', 'zh-Hant'],
        'keywords': p.get('tags', []),
        'wordCount': words,
        'author': {'@type': 'Person', '@id': PERSON, 'name': 'Wei-Ping Chan', 'alternateName': '詹偉平', 'url': SITE},
        'publisher': {'@type': 'Person', '@id': PERSON, 'name': 'Wei-Ping Chan', 'url': SITE},
        'isPartOf': {'@type': 'Blog', '@id': BLOG_ID, 'url': SITE + 'blog.html'},
    }
    return jsonld_script(obj)


def blog_jsonld(posts):
    obj = {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        '@id': BLOG_ID,
        'url': SITE + 'blog.html',
        'name': 'Field Notes | Wei-Ping Chan',
        'description': 'Blog posts by Wei-Ping Chan (詹偉平) on research, learning, AI and how knowledge is changing, in English and 中文.',
        'inLanguage': ['en', 'zh-Hant'],
        'author': {'@type': 'Person', '@id': PERSON, 'name': 'Wei-Ping Chan', 'url': SITE},
        'publisher': {'@type': 'Person', '@id': PERSON, 'name': 'Wei-Ping Chan', 'url': SITE},
        'blogPost': [{'@type': 'BlogPosting', '@id': p['abs_url'] + '#post', 'url': p['abs_url'],
                      'headline': p['title']['en'], 'datePublished': p['date'], 'image': p['abs_cover']}
                     for p in posts],
    }
    return jsonld_script(obj)


# ---------------------------------------------------------------- outputs
def update_index(posts, talks):
    s = read('index.html')
    s = fill(s, 'talks', talks_static(talks))
    if posts:
        s = fill(s, 'blog-latest', blog_latest_static(posts[0]))
    write('index.html', s)


def update_blog_page(posts):
    s = read('blog.html')
    s = fill(s, 'post-list', blog_list_static(posts))
    s = fill(s, 'jsonld', blog_jsonld(posts))
    write('blog.html', s)


def update_posts(posts):
    for p in posts:
        s = read(p['url'])
        if '<!-- seo:jsonld' not in s:
            s = s.replace('</head>', '  <!-- seo:jsonld (generated by tools/build_seo.py) -->\n  <!-- /seo:jsonld -->\n</head>', 1)
        s = fill(s, 'jsonld', post_jsonld(p))
        write(p['url'], s)


def update_sitemap(posts):
    s = read('sitemap.xml')
    s = re.sub(r'[ \t]*<url>\s*<loc>' + re.escape(SITE) + r'blog[^<]*</loc>.*?</url>\n', '', s, flags=re.S)
    newest = max((p['modified'] for p in posts), default=datetime.date.today().isoformat())
    blocks = [f'  <url>\n    <loc>{SITE}blog.html</loc>\n    <lastmod>{newest}</lastmod>\n    <priority>0.7</priority>\n  </url>\n']
    blocks += [f'  <url>\n    <loc>{p["abs_url"]}</loc>\n    <lastmod>{p["modified"]}</lastmod>\n    <priority>0.7</priority>\n  </url>\n'
               for p in posts]
    s = s.replace('</urlset>', ''.join(blocks) + '</urlset>')
    write('sitemap.xml', s)


def update_llms(posts, talks, pubs):
    tpl = read('tools/llms-template.md')
    post_lines = '\n'.join(f'- [{p["title"]["en"]}]({p["abs_url"]}): {p["excerpt"]["en"]} ({p["date"]}; also in 中文: {p["title"].get("zh", "")})'
                           for p in posts)
    talk_lines = '\n'.join(
        f'- [{pick(v["title"], "en")}]({v["id"]}): {pick(v.get("event", ""), "en")}, {fmt_date(v["date"], "en")}'
        + (' (in Mandarin)' if v.get('lang') == 'zh' else '')
        for v in talks)
    pub_lines = '\n'.join(f'- {p["headline"]}. {p["isPartOf"]["name"]}, {p["datePublished"]}. {p["url"]}' for p in pubs)
    short = (tpl.replace('{{BLOG_POSTS}}', post_lines).replace('{{TALKS}}', talk_lines)
             .replace('{{PUBLICATIONS}}', pub_lines))
    short = re.sub(r'<!--.*?-->\n?', '', short, flags=re.S).strip() + '\n'
    write('llms.txt', short)

    en_index = build_i18n.outside_scripts(read('index.html'), lambda p: build_i18n.strip_other_languages(p, 'en'))
    en_index = re.sub(r'<script\b.*?</script>', '', en_index, flags=re.S)
    faq = '\n\n'.join(f'### {q}\n\n{a}' for q, a in build_i18n.faq_items(en_index))
    full = [short.rstrip(), '', '## Frequently asked questions', '', faq, '', '## Blog posts (full text, English)', '']
    for p in posts:
        full += [f'### {p["title"]["en"]}', '',
                 f'URL: {p["abs_url"]}  ', f'Published: {p["date"]}  ', f'中文 title: {p["title"].get("zh", "")}', '',
                 article_markdown(p['body_html']), '']
    write('llms-full.txt', '\n'.join(full).rstrip() + '\n')


def main():
    posts = load_posts()
    talks = load_talks()
    pubs = load_publications()
    update_index(posts, talks)
    update_blog_page(posts)
    update_posts(posts)
    update_sitemap(posts)
    update_llms(posts, talks, pubs)


if __name__ == '__main__':
    main()
