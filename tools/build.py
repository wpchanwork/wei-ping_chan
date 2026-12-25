"""Build step for the site. Run it after every content change:

    python tools/build.py            (build + check)
    python tools/build.py --check    (check only, writes nothing)

Standard library only (Python 3.8+). Safe to run any number of times: a file is
rewritten only when its content changes.

What it does, in order
  1. index.html   Talks: copies data/talks.json into the page and writes the
                  static cards (same markup as main.js renders).
                  Latest posts: the 3 newest posts from data/blog-posts.js.
  2. blog.html    Tag chips, post count and the post list, from data/blog-posts.js.
  3. Every page   <head> block (title, description, canonical, hreflang,
                  Open Graph, Twitter, icons) from data/site.json, the head
                  script that picks language and palette before first paint,
                  and the JSON-LD block.
  4. blog/*.html  hreflang block, BlogPosting JSON-LD, static "More posts".
  5. zh/          中文 copies of every page and post (same markup, 中文 as the
                  default reading language, self canonical, reciprocal hreflang).
  6. Redirect stubs for retired URLs (data/site.json "redirects").
  7. sitemap.xml, llms.txt, llms-full.txt (from tools/llms-template.md).
  8. Checks: links and images resolve, JSON-LD and sitemap parse, every public
     page has a title, description and canonical and no noindex, tags balance.

Edit the sources (pages, data/*, blog/<slug>.html), never the generated parts:
text between <!-- build:NAME --> and <!-- /build:NAME --> and everything in zh/.
"""
import datetime
import hashlib
import html
import json
import os
import re
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_talks  # noqa: E402
import render_papers  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CHECK_ONLY = '--check' in sys.argv
SITE_DATA = json.loads((ROOT / 'data/site.json').read_text(encoding='utf-8'))
SITE = SITE_DATA['site']
PAGES = ['index.html', 'about.html', 'projects.html', 'collaborators.html', 'blog.html']
TODAY = datetime.date.today().isoformat()
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
HTML_LANG = {'en': 'en', 'zh': 'zh-Hant'}
OG_LOCALE = {'en': 'en_US', 'zh': 'zh_TW'}
PERSON_ID = SITE + '#person'
written, problems, warnings, no_film = [], [], [], []


# ------------------------------------------------------------------ helpers
def read(p):
    return (ROOT / p).read_text(encoding='utf-8')


def write(p, s):
    path = ROOT / p
    old = path.read_text(encoding='utf-8') if path.exists() else None
    if old == s:
        return False
    if CHECK_ONLY:
        problems.append(f'{p}: out of date (run python tools/build.py)')
        return True
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(s, encoding='utf-8', newline='\n')
    written.append(p)
    return True


def esc(t):
    return html.escape('' if t is None else str(t), quote=True).replace('&#x27;', "'")


def plain(t):
    """Text without tags, entities or 中文 break marks (U+200B)."""
    t = re.sub(r'<[^>]+>', '', str(t or ''))
    return html.unescape(t).replace('​', '').replace('&#8203;', '')


def fill(s, name, content, where=None):
    """Replace the text between <!-- build:name --> markers (insert them first if missing)."""
    pat = re.compile(r'([ \t]*)<!-- build:%s -->.*?<!-- /build:%s -->' % (re.escape(name), re.escape(name)), re.S)
    m = pat.search(s)
    block = '<!-- build:%s -->%s<!-- /build:%s -->' % (name, content, name)
    if m:
        return s[:m.start()] + m.group(1) + block + s[m.end():]
    if where is None:
        raise SystemExit(f'missing <!-- build:{name} --> markers')
    return where(s, block)


def jsonld_script(obj):
    return '\n  <script type="application/ld+json">\n' + json.dumps(obj, ensure_ascii=False, indent=2) + '\n  </script>\n  '


def url(lang, path):
    return SITE + ('zh/' if lang == 'zh' else '') + path


def fmt_date(d, lang):
    y, m, dd = (int(x) for x in d.split('-'))
    return f'{y} 年 {m} 月 {dd} 日' if lang == 'zh' else f'{MON[m - 1]} {dd}, {y}'


def image_size(path):
    """(width, height) of a JPEG or PNG, read from the file header."""
    b = (ROOT / path).read_bytes()
    if b[:8] == b'\x89PNG\r\n\x1a\n':
        return struct.unpack('>II', b[16:24])
    if b[:2] == b'\xff\xd8':
        i = 2
        while i < len(b):
            if b[i] != 0xFF:
                i += 1
                continue
            marker = b[i + 1]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                h, w = struct.unpack('>HH', b[i + 5:i + 9])
                return w, h
            i += 2 + struct.unpack('>H', b[i + 2:i + 4])[0]
    return None


def git_date(path):
    try:
        out = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', str(path)], cwd=ROOT,
                             capture_output=True, text=True, timeout=20).stdout.strip()
        return out or None
    except (OSError, subprocess.SubprocessError):
        return None


# ------------------------------------------------------------------ JS literal parser (data/blog-posts.js)
class JSLiteral:
    """Parse a JavaScript object/array literal (unquoted keys, '...' strings, trailing commas, comments)."""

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
        table = {'n': '\n', 't': '\t', 'r': '\r', 'b': '\b', 'f': '\f', 'v': '\v', '0': '\0'}
        while self.s[self.i] != q:
            ch = self.s[self.i]
            if ch == '\\':
                nxt = self.s[self.i + 1]
                if nxt == 'u':
                    out.append(chr(int(self.s[self.i + 2:self.i + 6], 16)))
                    self.i += 6
                    continue
                out.append(table.get(nxt, nxt))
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
    return JSLiteral(src, src.index(marker) + len(marker)).value()


# ------------------------------------------------------------------ data
REQUIRED_POST = ['slug', 'url', 'date', 'cover', 'coverPosition', 'tags', 'title', 'excerpt']


def load_posts():
    src = read('data/blog-posts.js')
    posts = js_value_after(src, 'window.BLOG_POSTS =')
    tag_zh = js_value_after(src, 'window.BLOG_TAG_ZH =')
    for n, p in enumerate(posts):
        miss = [k for k in REQUIRED_POST if not p.get(k)]
        if miss:
            raise SystemExit(f'data/blog-posts.js: post {n + 1} is missing {miss}')
        if p['url'] != f"blog/{p['slug']}.html":
            raise SystemExit(f"data/blog-posts.js: url must be blog/{p['slug']}.html")
        if not (ROOT / p['url']).exists():
            raise SystemExit(f"data/blog-posts.js: {p['url']} does not exist")
        for t in p['tags']:
            if t not in tag_zh:
                raise SystemExit(f'data/blog-posts.js: tag {t!r} has no 中文 label in BLOG_TAG_ZH')
        body = read(p['url'])
        p['articles'] = {l: (re.search(r'<article class="reading-card prose-post" lang="%s"[^>]*>(.*?)</article>' % ('en' if l == 'en' else 'zh-Hant'), body, re.S) or [None, ''])[1]
                         for l in ('en', 'zh')}
        p['modified'] = p.get('updated') or p['date']   # only changes when you set `updated` (real content edits)
        p['no'] = len(posts) - n
        p['mark'] = p.get('mark') or [2, 6, 10, 4, 8, 3, 7, 11, 5, 9, 1][(len(posts) - n - 1) % 11]
        p['size'] = image_size(p['cover'])
    posts.sort(key=lambda p: p['date'], reverse=True)
    return posts, tag_zh


POSTS, TAG_ZH = load_posts()
TALKS = json.loads(read('data/talks.json'))
PAPERS = render_papers.load(ROOT)
PAPER_PAGES = [p['page'] for p in PAPERS]
ZH_PATHS = set(PAGES) | {p['url'] for p in POSTS} | set(PAPER_PAGES)
for _p in PAPERS:   # title, description and share image of the paper pages (used by page_head)
    SITE_DATA['pages'][_p['page']] = {
        'type': 'WebPage', 'priority': '0.8', 'image': _p['dir'] + ('poster.jpg' if _p.get('film') else 'infographic-sm.jpg'),
        'title': {'en': _p['title'] + ' | Wei-Ping Chan', 'zh': _p['title'] + '｜詹偉平 Wei-Ping Chan'},
        'description': {'en': _p['msg']['en'], 'zh': _p['msg']['zh'].replace('~', '')}}


# ------------------------------------------------------------------ shared head parts
HEAD_SCRIPT = """<script>
    (function () {   /* reading language + palette before first paint (written by tools/build.py) */
      var d = document.documentElement, q = new URLSearchParams(location.search), l = q.get('lang'), t = q.get('theme'), T = ['amber', 'paper'];
      if (l !== 'en' && l !== 'zh') l = d.getAttribute('data-page-lang');
      if (l !== 'en' && l !== 'zh') { try { l = localStorage.getItem('wpc-blog-lang'); } catch (e) {} }
      if (l !== 'en' && l !== 'zh') l = 'en';
      if (t === 'night') t = 'amber'; else if (t === 'day') t = 'paper';
      if (t && T.indexOf(t) < 0) t = 'amber';
      if (T.indexOf(t) < 0) { try { t = localStorage.getItem('wpc-f-theme'); } catch (e) {} }
      if (T.indexOf(t) < 0) t = 'amber';
      d.setAttribute('data-reading', l); d.lang = l === 'zh' ? 'zh-Hant' : 'en'; d.setAttribute('data-theme', t);
      d.classList.remove('no-js');
    })();
  </script>"""


def set_head_script(s):
    pat = re.compile(r'<script>\s*\(function \(\) \{.*?wpc-blog-lang.*?</script>', re.S)
    if not pat.search(s):
        raise SystemExit('head script not found')
    return pat.sub(lambda m: HEAD_SCRIPT, s, count=1)


def alternates(path):
    return ''.join(f'\n  <link rel="alternate" hreflang="{HTML_LANG[l]}" href="{url(l, path)}">' for l in ('en', 'zh')) + \
        f'\n  <link rel="alternate" hreflang="x-default" href="{url("en", path)}">'


def page_head(page, lang):
    up = '../' * page.count('/')
    meta = SITE_DATA['pages'][page]
    title, desc = meta['title'][lang], meta['description'][lang]
    img = meta.get('image') or (POSTS[0]['cover'] if page == 'blog.html' else SITE_DATA['image'])
    og_type = 'profile' if meta['type'] == 'ProfilePage' else 'website'
    other = 'zh' if lang == 'en' else 'en'
    return (f'\n  <title>{esc(title)}</title>'
            f'\n  <meta name="description" content="{esc(desc)}">'
            f'\n  <link rel="canonical" href="{url(lang, page)}">' + alternates(page) +
            f'\n  <link rel="icon" href="{up}favicon.ico" sizes="any">'
            f'\n  <link rel="apple-touch-icon" href="{up}apple-touch-icon.png">'
            '\n  <meta name="author" content="Wei-Ping Chan">'
            f'\n  <meta property="og:type" content="{og_type}">'
            '\n  <meta property="og:site_name" content="Wei-Ping Chan 詹偉平">'
            f'\n  <meta property="og:title" content="{esc(title)}">'
            f'\n  <meta property="og:description" content="{esc(desc)}">'
            f'\n  <meta property="og:url" content="{url(lang, page)}">'
            f'\n  <meta property="og:image" content="{SITE + img}">'
            f'\n  <meta property="og:locale" content="{OG_LOCALE[lang]}">'
            f'\n  <meta property="og:locale:alternate" content="{OG_LOCALE[other]}">'
            '\n  <meta name="twitter:card" content="summary_large_image">'
            f'\n  <meta name="twitter:title" content="{esc(title)}">'
            f'\n  <meta name="twitter:description" content="{esc(desc)}">'
            f'\n  <meta name="twitter:image" content="{SITE + img}">\n  ')


def insert_after_viewport(s, block):
    m = re.search(r'<meta name="viewport"[^>]*>\n', s)
    return s[:m.end()] + '  ' + block + '\n' + s[m.end():]


def insert_before_head_end(s, block):
    i = s.index('</head>')
    return s[:i] + '  ' + block + '\n' + s[i:]


def set_page_head(s, page, lang):
    s = re.sub(r'[ \t]*<title>.*?</title>\n', '', s, count=1, flags=re.S) if '<!-- build:head -->' not in s else s
    s = re.sub(r'[ \t]*<meta name="description"[^>]*>\n', '', s, count=1) if '<!-- build:head -->' not in s else s
    s = fill(s, 'head', page_head(page, lang), insert_after_viewport)
    zh_title = SITE_DATA['pages'][page]['title']['zh']
    en_title = SITE_DATA['pages'][page]['title']['en']
    s = re.sub(r'(<html\b[^>]*?)\s+data-title-zh="[^"]*"', r'\1', s, count=1)
    s = re.sub(r'(<html\b[^>]*?)\s+data-title-en="[^"]*"', r'\1', s, count=1)
    s = re.sub(r'<html\b', f'<html data-title-zh="{esc(zh_title)}"' + (f' data-title-en="{esc(en_title)}"' if lang == 'zh' else ''), s, count=1)
    return set_head_script(s)


# ------------------------------------------------------------------ JSON-LD
def person_ref():
    return {'@id': PERSON_ID}


def person_full():
    p = SITE_DATA['person']
    orgs = {o['id']: o for o in SITE_DATA['organizations']}
    oeb = orgs['harvard-oeb']
    return {
        '@type': 'Person', '@id': PERSON_ID, 'name': SITE_DATA['name'], 'alternateName': p['alternateName'],
        'url': SITE, 'image': SITE + SITE_DATA['image'], 'email': 'mailto:' + SITE_DATA['email'],
        'jobTitle': p['jobTitle'], 'description': p['description'],
        'worksFor': [{'@id': SITE + '#' + o['id']} for o in SITE_DATA['organizations'] if o['id'] != 'harvard-oeb'],
        'affiliation': {'@type': 'Organization', 'name': oeb['name'], 'url': oeb['url'],
                        'parentOrganization': {'@type': 'CollegeOrUniversity', 'name': oeb['parent']['name'], 'sameAs': oeb['parent']['sameAs']}},
        'alumniOf': [dict({'@type': 'CollegeOrUniversity'}, **a) for a in p['alumniOf']],
        'award': p['award'], 'knowsAbout': p['knowsAbout'], 'sameAs': p['sameAs'],
    }


def person_brief():
    return {'@type': 'Person', '@id': PERSON_ID, 'name': SITE_DATA['name'], 'alternateName': SITE_DATA['nameZh'], 'url': SITE,
            'sameAs': SITE_DATA['person']['sameAs']}


def organizations():
    out = []
    for o in SITE_DATA['organizations']:
        if o['id'] == 'harvard-oeb':
            continue
        n = {'@type': o['type'], '@id': SITE + '#' + o['id'], 'name': o['name'], 'description': o['description'],
             'founder': person_ref()}
        for k in ('alternateName', 'url', 'foundingDate', 'nonprofitStatus'):
            if o.get(k):
                n[k] = o[k]
        if o.get('location'):
            n['location'] = {'@type': 'Place', 'name': o['location']}
        out.append(n)
    return out


def scholarly():
    return [{'@type': 'ScholarlyArticle', '@id': p['url'], 'headline': p['title'], 'datePublished': p['year'],
             'isPartOf': {'@type': 'Periodical', 'name': p['journal']}, 'url': p['url'], 'author': person_ref(),
             'citation': p['citation']} for p in SITE_DATA['publications']]


def video_node(v, lang):
    n = {'@type': 'VideoObject', 'name': v['nameZh'] if lang == 'zh' and v.get('nameZh') else v['name'], 'description': v['description'],
         'url': 'https://youtu.be/' + v['id'], 'embedUrl': 'https://www.youtube-nocookie.com/embed/' + v['id'],
         'thumbnailUrl': SITE + v['thumbnail'] if v.get('thumbnail') else f"https://i.ytimg.com/vi/{v['id']}/hqdefault.jpg",
         'inLanguage': v.get('inLanguage', 'en')}
    if v.get('contentUrl'):
        n['contentUrl'] = SITE + v['contentUrl']
    if v.get('duration'):
        n['duration'] = v['duration']
    if v.get('uploadDate'):
        n['uploadDate'] = v['uploadDate']
    else:
        problems.append(f"data/site.json: video {v['id']} has no uploadDate (YYYY-MM-DD, the YouTube publish date; Google requires uploadDate)")
    return n


def talk_events(lang):
    out = []
    for t in render_talks.sort_talks(TALKS):
        title = plain(t['title']['zh'] if lang == 'zh' and t['title'].get('zh') else t['title']['en'])
        ev = t.get('event')
        evtxt = plain(ev if isinstance(ev, str) else (ev.get(lang) or ev.get('en'))) if ev else ''
        n = {'@type': 'Event', 'name': title, 'startDate': t['date'], 'performer': person_ref(),
             'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode'}
        if t.get('id'):
            n['@id'] = url(lang, 'index.html') + '#' + t['id']
        if evtxt:
            n['description'] = evtxt
        if t.get('sessions'):
            n['location'] = [{'@type': 'Place', 'name': x['place'].get(lang) or x['place']['en']} for x in t['sessions']]
            n['endDate'] = t['sessions'][-1]['date']
        elif evtxt:
            n['location'] = {'@type': 'Place', 'name': evtxt}
        langs = t.get('lang') if isinstance(t.get('lang'), list) else [t.get('lang')]
        n['inLanguage'] = sorted({'en': 'en', 'zh': 'zh-Hant', 'mix': 'zh-Hant'}.get(x, 'en') for x in langs if x) + (['en'] if 'mix' in langs else [])
        img = t.get('poster') or (t.get('slide') or {}).get('src') or (t.get('eventShot') or {}).get('src')
        if img:
            n['image'] = SITE + img
        evl = t.get('eventLink')
        if evl:
            n['url'] = evl if isinstance(evl, str) else (evl.get(lang) or evl['en'])
        vid = render_talks.yt_id(t.get('video'))
        if vid:
            v = {'@type': 'VideoObject', 'name': t.get('videoTitle') or plain(t['title']['en']), 'url': 'https://youtu.be/' + vid,
                 'embedUrl': 'https://www.youtube-nocookie.com/embed/' + vid, 'thumbnailUrl': f'https://i.ytimg.com/vi/{vid}/hqdefault.jpg'}
            if t.get('videoUploadDate'):
                v['uploadDate'] = t['videoUploadDate']
            else:
                problems.append(f"data/talks.json: talk {t.get('id') or title!r} has a video but no videoUploadDate (YYYY-MM-DD, the YouTube publish date; Google requires uploadDate)")
            v['description'] = (title + (' · ' + evtxt if evtxt else ''))[:300]
            n['recordedIn'] = v
        out.append(n)
    return out


def breadcrumb(page, lang, name, extra=None):
    items = [{'@type': 'ListItem', 'position': 1, 'name': 'Home' if lang == 'en' else '首頁', 'item': url(lang, 'index.html')}]
    if extra:
        items.append({'@type': 'ListItem', 'position': 2, 'name': extra[0], 'item': url(lang, extra[1])})
    items.append({'@type': 'ListItem', 'position': len(items) + 1, 'name': name, 'item': url(lang, page)})
    return {'@type': 'BreadcrumbList', 'itemListElement': items}


def page_jsonld(page, lang):
    meta = SITE_DATA['pages'][page]
    il = HTML_LANG[lang]
    webpage = {'@type': meta['type'], '@id': url(lang, page) + '#webpage', 'url': url(lang, page), 'name': meta['title'][lang],
               'description': meta['description'][lang], 'inLanguage': il, 'isPartOf': {'@id': SITE + '#website'}}
    graph = [{'@type': 'WebSite', '@id': SITE + '#website', 'url': SITE, 'name': 'Wei-Ping Chan', 'alternateName': '詹偉平',
              'inLanguage': ['en', 'zh-Hant'], 'publisher': person_ref()}]
    if page == 'index.html':
        webpage['mainEntity'] = person_ref()
        webpage['primaryImageOfPage'] = SITE + SITE_DATA['image']
        graph += [webpage, person_full()] + organizations() + scholarly()
        graph += [video_node(v, lang) for v in SITE_DATA['videos'] if v.get('page') == 'index.html']
        graph += talk_events(lang)
    elif page == 'blog.html':
        webpage['@id'] = SITE + 'blog.html#blog' if lang == 'en' else url(lang, page) + '#blog'
        webpage['author'] = person_ref()
        webpage['blogPost'] = [{'@type': 'BlogPosting', '@id': url(lang, p['url']) + '#post', 'url': url(lang, p['url']),
                                'headline': plain(p['title'][lang]), 'datePublished': p['date'], 'image': SITE + p['cover']} for p in POSTS]
        graph += [webpage, person_brief(), breadcrumb(page, lang, 'Blog' if lang == 'en' else '部落格')]
    else:
        webpage['about' if page != 'about.html' else 'mainEntity'] = person_ref()
        names = {'about.html': ('About me', '關於我'), 'projects.html': ('Projects', '專案'), 'collaborators.html': ('Collaborations', '合作')}[page]
        graph += [webpage, person_full() if page == 'about.html' else person_brief(), breadcrumb(page, lang, names[0 if lang == 'en' else 1])]
        if page == 'about.html':
            graph += organizations()
    return jsonld_script({'@context': 'https://schema.org', '@graph': graph})


def paper_jsonld(p, lang):
    u, il = url(lang, p['page']), HTML_LANG[lang]
    meta = SITE_DATA['pages'][p['page']]
    art = {'@type': 'ScholarlyArticle', '@id': p['url'], 'headline': p['title'], 'datePublished': p['year'], 'url': p['url'], 'author': person_ref(),
           'isPartOf': {'@type': 'Periodical', 'name': p['journal']}}
    graph = [{'@type': 'WebPage', '@id': u + '#webpage', 'url': u, 'name': meta['title'][lang], 'description': meta['description'][lang], 'inLanguage': il,
              'isPartOf': {'@id': SITE + '#website'}, 'primaryImageOfPage': SITE + meta['image'], 'about': {'@id': p['url']}, 'author': person_ref()},
             art, person_brief(), breadcrumb(p['page'], lang, p['title'])]
    if p.get('yt'):
        m, sec = p['dur'].split(':')
        graph.append(video_node({'id': p['yt'], 'name': 'Explainer film: ' + p['title'], 'description': p['msg']['en'], 'thumbnail': p['dir'] + 'poster.jpg',
                                 'duration': f'PT{m}M{sec}S', 'uploadDate': p.get('ytDate')}, lang))
    elif p.get('film'):
        no_film.append(p['slug'])
    return jsonld_script({'@context': 'https://schema.org', '@graph': graph})


def post_jsonld(p, lang):
    u = url(lang, p['url'])
    words = len(plain(p['articles']['en']).split())
    authors = [{'@type': 'Person', '@id': PERSON_ID, 'name': SITE_DATA['name'], 'alternateName': SITE_DATA['nameZh'], 'url': SITE}]
    for c in p.get('coauthors') or []:
        a = {'@type': 'Person', 'name': c['name']}
        if c.get('nameZh'):
            a['alternateName'] = c['nameZh']
        authors.append(a)
    node = {'@type': 'BlogPosting', '@id': u + '#post', 'mainEntityOfPage': u, 'url': u,
            'headline': plain(p['title'][lang]), 'alternativeHeadline': plain(p['title']['zh' if lang == 'en' else 'en']),
            'description': plain(p['excerpt'][lang]), 'image': SITE + p['cover'], 'datePublished': p['date'], 'dateModified': p['modified'],
            'inLanguage': HTML_LANG[lang], 'keywords': p['tags'], 'wordCount': words,
            'author': authors if len(authors) > 1 else authors[0],
            'publisher': {'@type': 'Person', '@id': PERSON_ID, 'name': SITE_DATA['name'], 'url': SITE},
            'isPartOf': {'@type': 'Blog', '@id': SITE + 'blog.html#blog', 'url': url(lang, 'blog.html')}}
    crumbs = breadcrumb(p['url'], lang, plain(p['title'][lang]), ('Blog' if lang == 'en' else '部落格', 'blog.html'))
    return jsonld_script({'@context': 'https://schema.org', '@graph': [node, crumbs]})


# ------------------------------------------------------------------ generated HTML blocks
def card(p, in_blog, first):
    w, h = p['size'] or (2000, 1333)
    zh_title = p['title']['zh'].replace('​', '&#8203;')
    tags = ''
    if in_blog:
        tags = '<span class="pc-tags">' + ''.join(f'<span data-lang="en">{esc(t)}</span><span data-lang="zh" lang="zh-Hant">{esc(TAG_ZH[t])}</span>' for t in p['tags']) + '</span>'
    cls = 'post-card reveal' + (' feature perch' if in_blog and first else '')
    data_tags = f' data-tags="{esc(" ".join(p["tags"]))}"' if in_blog else ''
    return (f'\n          <a class="{cls}" href="{p["url"]}"{data_tags} style="--c:var(--m{p["mark"]})">'
            f'\n            <span class="pc-no" aria-hidden="true"><i></i>No. {p["no"]:02d}</span>'
            f'\n            <div class="pc-img"><img src="{esc(p["cover"])}" alt="" width="{w}" height="{h}" loading="lazy" style="object-position:{esc(p["coverPosition"])}"></div>'
            f'\n            <div class="pc-body">'
            f'\n              <div class="pc-meta mono"><time datetime="{p["date"]}"><span data-lang="en">{fmt_date(p["date"], "en")}</span><span data-lang="zh" lang="zh-Hant">{fmt_date(p["date"], "zh")}</span></time>{tags}</div>'
            f'\n              <h3><span data-lang="en">{esc(p["title"]["en"])}</span><span data-lang="zh" lang="zh-Hant">{zh_title}</span></h3>'
            f'\n              <p data-lang="en">{esc(p["excerpt"]["en"])}</p>'
            f'\n              <p data-lang="zh" lang="zh-Hant">{esc(p["excerpt"]["zh"])}</p>'
            f'\n            </div>'
            f'\n          </a>')


def latest_posts_html():
    return '\n        <div class="posts">' + ''.join(card(p, False, i == 0) for i, p in enumerate(POSTS[:3])) + '\n        </div>\n        '


def blog_list_html():
    counts = {}
    for p in POSTS:
        for t in p['tags']:
            counts[t] = counts.get(t, 0) + 1
    chips = (f'<button type="button" class="chip-btn" data-tag="all" aria-pressed="true"><span data-lang="en">All</span><span data-lang="zh" lang="zh-Hant">全部</span><span class="n">{len(POSTS)}</span></button>' +
             ''.join(f'<button type="button" class="chip-btn" data-tag="{esc(t)}" aria-pressed="false"><span data-lang="en">{esc(t)}</span><span data-lang="zh" lang="zh-Hant">{esc(TAG_ZH[t])}</span><span class="n">{counts[t]}</span></button>'
                     for t in sorted(counts)))
    return ('\n        <div class="bl-head">'
            '\n          <div class="chips" role="group" aria-label="Filter posts by tag / 依標籤篩選">'
            f'\n            {chips}'
            '\n          </div>'
            f'\n          <p class="bl-count mono" id="bl-count" aria-live="polite"><span data-lang="en">{len(POSTS)} posts · newest first</span><span data-lang="zh" lang="zh-Hant">{len(POSTS)} 篇文章 · 由新到舊</span></p>'
            '\n        </div>'
            '\n        <div class="post-list" id="post-list">' + ''.join(card(p, True, i == 0) for i, p in enumerate(POSTS)) +
            '\n        </div>\n        ')


def more_posts_html(slug, lang):
    """Same markup as renderMore() in assets/js/blog-post.js (which replaces it at runtime)."""
    others = [p for p in POSTS if p['slug'] != slug][:3]
    cards = ''.join(
        f'<a class="more-card" href="../{p["url"]}">'
        f'<img src="../{esc(p["cover"])}" alt="" loading="lazy" style="object-position:{esc(p["coverPosition"])}">'
        f'<div class="more-card-body"><div class="more-card-date">{esc(fmt_date_long(p["date"], lang))}</div>'
        f'<div class="more-card-title" lang="{HTML_LANG[lang]}">{esc(p["title"][lang])}</div></div></a>' for p in others)
    return f'<div class="more-grid" id="more-grid">{cards}</div>'


def fmt_date_long(d, lang):
    y, m, dd = (int(x) for x in d.split('-'))
    months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    return f'{y} 年 {m} 月 {dd} 日' if lang == 'zh' else f'{months[m - 1]} {dd}, {y}'


# ------------------------------------------------------------------ page builders
def build_index(s):
    data = json.dumps(TALKS, ensure_ascii=False, indent=1)
    talks = ('\n        <script type="application/json" id="talks-data">\n' + data + '\n        </script>'
             '\n        <div class="talks-grid" data-talks="talks-data">' + render_talks.render_all(TALKS) + '</div>\n        ')

    def wrap_talks(s, block):
        m = re.search(r'[ \t]*<script type="application/json" id="talks-data">.*?</script>\s*<div class="talks-grid" data-talks="talks-data">.*?</article></div>\n', s, re.S)
        return s[:m.start()] + '        ' + block + '\n' + s[m.end():]

    def wrap_posts(s, block):
        m = re.search(r'[ \t]*<div class="posts">.*?</a>\s*</div>\n', s, re.S)
        return s[:m.start()] + '        ' + block + '\n' + s[m.end():]
    s = fill(s, 'talks', talks, wrap_talks)
    s = fill(s, 'latest-posts', latest_posts_html(), wrap_posts)
    s = fill(s, 'pubs', render_papers.pubs_html(PAPERS))
    return s


def build_blog(s):
    def wrap(s, block):
        m = re.search(r'[ \t]*<div class="bl-head">.*?<div class="post-list" id="post-list">.*?</a>\s*</div>\n', s, re.S)
        return s[:m.start()] + '        ' + block + '\n' + s[m.end():]
    return fill(s, 'blog-list', blog_list_html(), wrap)


def build_page(page):
    s = read(page)
    if page == 'index.html':
        s = build_index(s)
    elif page == 'blog.html':
        s = build_blog(s)
    elif page == 'projects.html':
        for p in PAPERS:
            if p.get('plate'):
                s = fill(s, 'film-' + p['plate'], render_papers.card_media(p))
                s = fill(s, 'more-' + p['plate'], render_papers.card_more(p))
    s = set_page_head(s, page, 'en')
    s = fill(s, 'jsonld', page_jsonld(page, 'en'), insert_before_head_end)
    return s


def build_paper(p):
    s = render_papers.page(p, PAPERS, read('projects.html'), image_size)
    s = set_page_head(s, p['page'], 'en')
    return fill(s, 'jsonld', paper_jsonld(p, 'en'))


def zh_paper(en_src, p):
    s = set_page_head(en_src, p['page'], 'zh')
    s = fill(s, 'jsonld', paper_jsonld(p, 'zh'))
    return zh_html_tag(zh_paths(s, p['page']), '../../')


def build_post(p):
    s = read(p['url'])
    s = set_head_script(s)
    s = re.sub(r'(<html\b[^>]*?)\s+data-title-zh="[^"]*"', r'\1', s, count=1)

    def after_canonical(s, block):
        m = re.search(r'<link rel="canonical"[^>]*>\n', s)
        return s[:m.end()] + '  ' + block + '\n' + s[m.end():]
    s = fill(s, 'alternates', alternates(p['url']) + f'\n  <meta property="og:locale" content="en_US">\n  <meta property="og:locale:alternate" content="zh_TW">\n  ', after_canonical)
    s = fill(s, 'jsonld', post_jsonld(p, 'en'), insert_before_head_end)

    def wrap_more(s, block):
        m = re.search(r'[ \t]*<div class="more-grid" id="more-grid">.*?</div>(?=\s*<a href="\.\./blog\.html" class="btn-spectral")', s, re.S)
        if not m:
            m = re.search(r'[ \t]*<div class="more-grid" id="more-grid"></div>', s)
        return s[:m.start()] + '      ' + block + s[m.end():]
    s = fill(s, 'more-posts', more_posts_html(p['slug'], 'en'), wrap_more)
    return s


# ------------------------------------------------------------------ 中文 copies
PATH_ATTRS = r'(?:href|src|poster|data-src|data-mp4|data-poster|data-vtt-en|data-vtt-zh|data-fallback|data-href-zh)'


def zh_paths(s, depth_root):
    """Rewrite relative URLs for a copy one folder deeper (zh/...). Links to pages that have a
    zh copy stay as they are (they now point at the 中文 copy); everything else gets ../ ."""
    parts = re.split(r'(?<=<script)(\b[^>]*>.*?)(?=</script>)', s, flags=re.S)   # odd parts = script attributes + body

    def fix(m):
        attr, v = m.group(1), m.group(2)
        if not v or re.match(r'^(https?:|mailto:|tel:|#|data:|javascript:|//)', v):
            return m.group(0)
        path = re.split(r'[?#]', v)[0]
        resolved = os.path.normpath(os.path.join(os.path.dirname(depth_root), path)).replace('\\', '/')
        if attr == 'href' and resolved in ZH_PATHS:
            return m.group(0)
        return f'{attr}="../{v}"'
    for i, part in enumerate(parts):
        if i % 2:   # inside <script ...>: fix the src attribute only, never the script body
            j = part.index('>')
            parts[i] = re.sub(r'\b(src)="([^"]*)"', fix, part[:j]) + part[j:]
        else:
            parts[i] = re.sub(r'\b(' + PATH_ATTRS + r')="([^"]*)"', fix, part)
    return ''.join(parts)


def zh_html_tag(s, root_prefix):
    def fix(m):
        tag = m.group(0)
        tag = re.sub(r'\s(lang|data-reading|data-page-lang|data-root)="[^"]*"', '', tag)
        return tag.replace('<html', f'<html lang="zh-Hant" data-reading="zh" data-page-lang="zh" data-root="{root_prefix}"', 1)
    return re.sub(r'<html\b[^>]*>', fix, s, count=1)


def zh_page(en_src, page):
    s = set_page_head(en_src, page, 'zh')
    s = fill(s, 'jsonld', page_jsonld(page, 'zh'))
    s = zh_paths(s, page)
    s = zh_html_tag(s, '../')
    return s.replace('<!DOCTYPE html>', f'<!DOCTYPE html>\n<!-- 中文 copy generated by tools/build.py from {page}. Do not edit: edit ../{page} and run the build. -->', 1)


def zh_post(en_src, p):
    s = en_src
    t, d = plain(p['title']['zh']), plain(p['excerpt']['zh'])
    zu = url('zh', p['url'])
    s = re.sub(r'<title>.*?</title>', f'<title>{esc(t)}｜詹偉平 Wei-Ping Chan</title>', s, count=1, flags=re.S)
    s, n = re.subn(r'<meta name="description" content="[^"]*"\s*/?>', f'<meta name="description" content="{esc(d)}">', s, count=1)
    if not n:
        raise SystemExit(f"{p['url']}: no <meta name=\"description\">")
    s = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{zu}">', s, count=1)
    s = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{zu}">', s, count=1)
    s = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{esc(t)}">', s, count=1)
    s = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{esc(d)}">', s, count=1)
    s = re.sub(r'<meta name="twitter:title" content="[^"]*">', f'<meta name="twitter:title" content="{esc(t)}">', s, count=1)
    s = fill(s, 'alternates', alternates(p['url']) + '\n  <meta property="og:locale" content="zh_TW">\n  <meta property="og:locale:alternate" content="en_US">\n  ')
    s = fill(s, 'jsonld', post_jsonld(p, 'zh'))
    s = fill(s, 'more-posts', more_posts_html(p['slug'], 'zh'))
    s = zh_paths(s, p['url'])
    s = zh_html_tag(s, '../../')
    return s.replace('<!DOCTYPE html>', f'<!DOCTYPE html>\n<!-- 中文 copy generated by tools/build.py from {p["url"]}. Do not edit: edit ../../{p["url"]} and run the build. -->', 1)


# ------------------------------------------------------------------ redirects, sitemap, llms
def redirect_stub(src, dest):
    rel = os.path.relpath(dest, os.path.dirname(src) or '.').replace('\\', '/')
    return f'''<!DOCTYPE html>
<!-- Redirect stub generated by tools/build.py (data/site.json "redirects"). This old URL now lives at {dest}. -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex, follow">
  <title>Moved | Wei-Ping Chan</title>
  <link rel="canonical" href="{SITE + dest}">
  <meta http-equiv="refresh" content="0; url={rel}">
  <script>location.replace('{rel}' + location.hash);</script>
</head>
<body>
  <p>This page has moved to <a href="{rel}">{SITE + dest}</a>.</p>
</body>
</html>
'''


def sitemap(changed):
    old = {}
    if (ROOT / 'sitemap.xml').exists():
        for m in re.finditer(r'<loc>([^<]+)</loc>\s*<lastmod>([^<]+)</lastmod>', read('sitemap.xml')):
            old[m.group(1)] = m.group(2)
    entries = [(pg, SITE_DATA['pages'][pg]['priority']) for pg in PAGES + PAPER_PAGES] + [(p['url'], '0.7') for p in POSTS]
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for path, prio in entries:
        links = ''.join(f'\n    <xhtml:link rel="alternate" hreflang="{HTML_LANG[l]}" href="{url(l, path)}"/>' for l in ('en', 'zh'))
        links += f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{url("en", path)}"/>'
        for l in ('en', 'zh'):
            u = url(l, path)
            file = ('zh/' if l == 'zh' else '') + path
            last = TODAY if (file in changed or u not in old) else old[u]
            post = next((p for p in POSTS if p['url'] == path), None)
            if post and last < post['modified']:
                last = post['modified']
            out.append(f'  <url>\n    <loc>{u}</loc>\n    <lastmod>{last}</lastmod>\n    <priority>{prio}</priority>{links}\n  </url>')
    out.append('</urlset>\n')
    return '\n'.join(out)


def article_text(body_html):
    s = re.sub(r'<svg.*?</svg>', '', body_html, flags=re.S)
    s = re.sub(r'(<span class="flow-step[^"]*">)<b>\d+</b>', r'\1', s)
    s = re.sub(r'<div class="flow-steps">(.*?)</div>',
               lambda m: '<p>' + ' → '.join(plain(x).strip() for x in re.findall(r'<span class="flow-step[^"]*">(.*?)</span>', m.group(1), re.S)) + '</p>', s, flags=re.S)
    s = re.sub(r'<div class="contrast-item[^"]*">(.*?)</div>', r'<p>\1</p>', s, flags=re.S)
    s = re.sub(r'<small>(.*?)</small>', r'\1: ', s, flags=re.S)
    s = re.sub(r'<a class="reading-link" href="([^"]+)"[^>]*>\s*<span><span class="rl-src">(.*?)</span><span class="rl-title">(.*?)</span></span>\s*</a>',
               r'<li>\3 (\2): \1</li>', s, flags=re.S)
    out = []
    for m in re.finditer(r'<(h2|p|figcaption|li)\b[^>]*>(.*?)</\1>', s, re.S):
        tag, txt = m.group(1), re.sub(r'\s+', ' ', plain(m.group(2).replace('<br>', ' '))).strip()
        if txt:
            out.append(('#### ' if tag == 'h2' else 'Figure: ' if tag == 'figcaption' else '- ' if tag == 'li' else '') + txt)
    return '\n\n'.join(out)


def llms():
    tpl = read('tools/llms-template.md')
    tpl = re.sub(r'<!--.*?-->\n?', '', tpl, flags=re.S)
    posts = '\n'.join(f"- [{plain(p['title']['en'])}]({SITE + p['url']}) ({p['date']}; 中文: {plain(p['title']['zh'])}, {url('zh', p['url'])}): {plain(p['excerpt']['en'])}" for p in POSTS)
    pubs = '\n'.join(f"- {p['authors']} ({p['year']}). {p['title']}. {p['citation']}. {p['url']}" for p in SITE_DATA['publications'])
    pubs += '\n\nOne page per publication, with supporting material (film, comic, infographic, audio):\n\n' + '\n'.join(f"- [{p['title']}]({SITE + p['page']}): {p['msg']['en']}" + (' (preprint, not yet peer reviewed)' if p.get('preprint') else '') for p in PAPERS)
    talks = []
    for t in render_talks.sort_talks(TALKS):
        ev = t.get('event')
        evtxt = plain(ev if isinstance(ev, str) else ev['en']) if ev else ''
        langs = t.get('lang') if isinstance(t.get('lang'), list) else [t.get('lang')]
        ln = ', '.join(render_talks.TALK_UI['langName'][x]['en'] for x in langs if x in render_talks.TALK_UI['langName'])
        title = plain(t['title']['en'])
        if t.get('original') == 'zh':
            title += f" ({plain(t['title']['zh'])})"
        rec = (f"; recording: {t['video']}" + (f" (video: {t['videoTitle']})" if t.get('videoTitle') else '')) if t.get('video') else '; no recording'
        talks.append(f"- {t['date']}: {title}. {evtxt}. Language: {ln}{rec}")
    out = tpl.replace('{{BLOG_POSTS}}', posts).replace('{{PUBLICATIONS}}', pubs).replace('{{TALKS}}', '\n'.join(talks)).replace('{{SITE}}', SITE)
    out = out.strip() + '\n'
    full = [out, '\n---\n\n# Full text of the blog posts (English)\n']
    for p in POSTS:
        full.append(f"\n## {plain(p['title']['en'])}\n\nURL: {SITE + p['url']}\n中文: {url('zh', p['url'])}\nPublished: {p['date']}\n\n{article_text(p['articles']['en'])}\n")
    return out, ''.join(full)


# ------------------------------------------------------------------ checks
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'param'}
OPTIONAL_END = {'p', 'li', 'option', 'tr', 'td', 'th', 'thead', 'tbody', 'dt', 'dd'}


class TagCheck(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.errors = [], []

    def handle_starttag(self, tag, attrs):
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                for t, ln in self.stack[i + 1:]:
                    if t not in OPTIONAL_END:
                        self.errors.append(f'<{t}> opened on line {ln} is not closed before </{tag}> (line {self.getpos()[0]})')
                del self.stack[i:]
                return
        self.errors.append(f'stray </{tag}> on line {self.getpos()[0]}')


def check_file(path, public=True):
    s = read(path)
    tc = TagCheck()
    tc.feed(s)
    tc.close()
    left = [t for t, _ in tc.stack if t not in OPTIONAL_END]
    for e in tc.errors[:5]:
        problems.append(f'{path}: {e}')
    if left:
        problems.append(f'{path}: unclosed tags at end: {left[:5]}')
    if public:
        for need, pat in [('title', r'<title>[^<]+</title>'), ('meta description', r'<meta name="description" content="[^"]{20,}"'),
                          ('canonical', r'<link rel="canonical" href="https://'), ('hreflang', r'hreflang="zh-Hant"')]:
            if not re.search(pat, s):
                problems.append(f'{path}: no {need}')
        if 'noindex' in s:
            problems.append(f'{path}: contains noindex')
        if re.search(r'\.\./_shared|design-concepts|design concept|Preview tool|removed on launch', s):
            problems.append(f'{path}: prototype leftovers')
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
        try:
            json.loads(m.group(1))
        except ValueError as e:
            problems.append(f'{path}: JSON-LD does not parse ({e})')
    base = os.path.dirname(path)
    markup = re.sub(r'(<script\b[^>]*>).*?</script>', r'\1</script>', s, flags=re.S)   # keep <script src>, drop bodies
    for m in re.finditer(r'\b' + PATH_ATTRS + r'="([^"]*)"', markup):
        v = m.group(1)
        if not v or re.match(r'^(https?:|mailto:|tel:|#|data:|javascript:|//)', v):
            continue
        target = os.path.normpath(os.path.join(base, re.split(r'[?#]', v)[0]))
        if not (ROOT / target).exists():
            problems.append(f'{path}: broken link or file {v}')
    for m in re.finditer(r'url\((?![\'"]?(?:#|data:|https?:))[\'"]?([^\'")]+)', markup):
        target = os.path.normpath(os.path.join(base, m.group(1)))
        if not (ROOT / target).exists():
            problems.append(f'{path}: broken url() {m.group(1)}')
    for m in re.finditer(r'src="(\.\./[^"]+)"', markup):
        pass


def check_data():
    for t in TALKS:
        for p in [t.get('poster'), (t.get('slide') or {}).get('src'), (t.get('eventShot') or {}).get('src')] + [x['src'] for x in t.get('photos') or []]:
            if p and not (ROOT / p).exists():
                problems.append(f'data/talks.json: missing image {p}')
        if t.get('video') and not render_talks.yt_id(t['video']):
            warnings.append(f"data/talks.json: {t.get('id')}: video is not a YouTube link (shown as a plain link)")
        if not t.get('id'):
            warnings.append(f"data/talks.json: talk {t['date']} has no id (no anchor, no Event @id)")
    for p in POSTS:
        if not (ROOT / p['cover']).exists():
            problems.append(f"data/blog-posts.js: missing cover {p['cover']}")
    for page in ['index.html', 'collaborators.html']:
        for pid in set(re.findall(r'photoId:"([^"]+)"', read(page))):
            if not (ROOT / f'imgs/web/{pid}.jpg').exists():
                problems.append(f'{page}: PHOTOS photoId {pid} has no imgs/web/{pid}.jpg')
    for f in [p['cover'] for p in POSTS] + [v.get('contentUrl') for v in SITE_DATA['videos']]:
        if f and (ROOT / f).exists() and (ROOT / f).stat().st_size > 25 * 1024 * 1024:
            problems.append(f'{f}: larger than 25 MB')
    for name, txt in [('data/site.json', read('data/site.json')), ('data/talks.json', read('data/talks.json')), ('data/blog-posts.js', read('data/blog-posts.js'))]:
        if '—' in txt:
            warnings.append(f'{name}: contains an em dash (—); site copy uses commas, colons or ｜ instead')


def check_sizes():
    big = []
    for d in ['assets', 'imgs/web', 'blog', 'data']:
        for f in (ROOT / d).rglob('*'):
            if f.is_file() and f.stat().st_size > 5 * 1024 * 1024:
                big.append(f'{f.relative_to(ROOT).as_posix()} ({f.stat().st_size / 1048576:.1f} MB)')
    if big:
        warnings.append('files over 5 MB in tracked folders: ' + ', '.join(big))


# ------------------------------------------------------------------ main
def main():
    changed = set()
    for page in PAGES:
        s = build_page(page)
        if write(page, s):
            changed.add(page)
        if write('zh/' + page, zh_page(s, page)):
            changed.add('zh/' + page)
    for p in PAPERS:
        s = build_paper(p)
        if write(p['page'], s):
            changed.add(p['page'])
        if write('zh/' + p['page'], zh_paper(s, p)):
            changed.add('zh/' + p['page'])
    if no_film:
        warnings.append('data/papers.json: no YouTube id yet (the page says the film is coming): ' + ', '.join(dict.fromkeys(no_film)))
    for p in POSTS:
        s = build_post(p)
        if write(p['url'], s):
            changed.add(p['url'])
        if write('zh/' + p['url'], zh_post(s, p)):
            changed.add('zh/' + p['url'])
    for src, dest in SITE_DATA['redirects'].items():
        write(src, redirect_stub(src, dest))
    write('sitemap.xml', sitemap(changed))
    short, full = llms()
    write('llms.txt', short)
    write('llms-full.txt', full)

    # checks
    for page in PAGES + PAPER_PAGES + ['zh/' + p for p in PAGES + PAPER_PAGES] + [p['url'] for p in POSTS] + ['zh/' + p['url'] for p in POSTS]:
        check_file(page)
    for src in SITE_DATA['redirects']:
        check_file(src, public=False)
    try:
        ET.fromstring(read('sitemap.xml').encode('utf-8'))
    except ET.ParseError as e:
        problems.append(f'sitemap.xml does not parse: {e}')
    if 'Sitemap: ' + SITE + 'sitemap.xml' not in read('robots.txt'):
        problems.append('robots.txt: no Sitemap line')
    # permanent URLs: every address ever published must keep working (page or redirect stub)
    perm_path = ROOT / 'data' / 'permanent-urls.txt'
    perm = [l.strip() for l in perm_path.read_text(encoding='utf-8').splitlines() if l.strip() and not l.startswith('#')]
    current = PAGES + PAPER_PAGES + ['zh/' + p for p in PAGES + PAPER_PAGES] + [p['url'] for p in POSTS] + ['zh/' + p['url'] for p in POSTS]
    new_urls = [u for u in current if u not in perm]
    if new_urls and not CHECK_ONLY:
        with perm_path.open('a', encoding='utf-8') as f:
            f.write(''.join(u + '\n' for u in new_urls))
        written.append('data/permanent-urls.txt')
    for u in perm:
        target = u if u.endswith('.html') else (u.rstrip('/') + '/index.html' if u else 'index.html')
        if not (ROOT / target).exists():
            problems.append(f'permanent URL {u!r} no longer works: keep the page or add it to data/site.json "redirects"')
    check_data()
    check_sizes()
    stale = [w for w in re.findall(r'17,000|17000|\b1427\b|6\+ countries|50\+ years|founding director|Founding Director|sos-commons', read('llms.txt') + read('llms-full.txt'))]
    if stale:
        problems.append(f'llms*.txt: outdated facts {sorted(set(stale))}')

    print(f'Pages: {len(PAGES)} + {len(PAGES)} 中文 copies | Posts: {len(POSTS)} + {len(POSTS)} 中文 copies | '
          f'Talks: {len(TALKS)} | Redirect stubs: {len(SITE_DATA["redirects"])}')
    print(('Would write' if CHECK_ONLY else 'Wrote') + f' {len(written)} file(s)' + (': ' + ', '.join(written) if written else ' (everything was up to date)'))
    for w in warnings:
        print('WARNING', w)
    for p in problems:
        print('PROBLEM', p)
    print('OK, all checks passed.' if not problems else f'{len(problems)} problem(s) found.')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
