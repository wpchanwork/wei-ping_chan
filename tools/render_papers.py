"""Paper pages (research/<slug>.html), the publication list on the home page and the paper cards on the
Projects page, all rendered from data/papers.json. Called by tools/build.py; never edit the output by hand.
Media per paper live in assets/research/<slug>/: poster.jpg, teaser.mp4, audio.mp3, comic-1.jpg ...,
infographic.jpg, infographic-sm.jpg, icon-crop.jpg."""
import html
import json
import re

ICONS = {
    'mountain': '<path d="M4 40 17 17l7 10 6-9 14 22z"/><path d="M8 33h32M13 25h22" stroke-dasharray="2 3"/><path d="M39 17V6m-4 4 4-4 4 4"/>',
    'waves': '<path d="M4 16c7-14 13-14 20 0s13 14 20 0"/><path d="M4 35c2-7 5-7 7 0s5 7 7 0 5-7 7 0 5 7 7 0 5-7 7 0 4 6 5 2"/>',
    'spectrum': '<path d="M23 14c-3-8-15-9-17-4-1 6 4 12 14 12-7 1-10 6-8 11 3 6 10 1 11-7z"/><path d="M28 9v30M33 13v22M38 9v30M43 17v14"/>',
    'wings': '<path d="M23 23C18 10 8 5 5 9c-3 6 6 15 18 14z"/><path d="M23 23C13 20 8 27 10 34c3 7 12 1 13-11z"/><path d="M25 23c5-13 15-18 18-14 3 6-6 15-18 14z"/><path d="M25 23c10-3 15 4 13 11-3 7-12 1-13-11z"/><path d="M24 17v18"/>',
    'parcel': '<path d="M5 14 24 5l19 9v20l-19 9-19-9z"/><path d="M5 14l19 9 19-9M24 23v20"/><path d="M34 27c-1-3-5-3-5 0 0 2 2 3 5 2 3-1 5-3 5-5 0-3-4-2-5 3z"/>',
    'daynight': '<circle cx="24" cy="24" r="11"/><path d="M24 13a11 11 0 0 0 0 22z" fill="currentColor"/><path d="M38 24h6M34 14l4-4M34 34l4 4M24 7V3"/><path d="M8 12v4M6 14h4M5 31v4M3 33h4"/>',
    'eyes': '<circle cx="14" cy="18" r="8"/><circle cx="34" cy="18" r="8"/><circle cx="14" cy="18" r="2.5" fill="currentColor"/><circle cx="34" cy="18" r="2.5" fill="currentColor"/><path d="M10 26 24 45l14-19M18 26l6 8 6-8"/>',
    'lamp': '<path d="M18 26c-5-3-7-7-7-11a13 13 0 0 1 26 0c0 4-2 8-7 11v5H18z"/><path d="M19 36h10M21 41h6"/><path d="M24 20c-2-5-7-5-7-2 0 2 3 3 7 2 4 1 7 0 7-2 0-3-5-3-7 2z"/>',
    'flower': '<circle cx="17" cy="21" r="4"/><path d="M17 17c-4-5-2-10 0-10s4 5 0 10zM21 21c5-4 10-2 10 0s-5 4-10 0zM17 25c4 5 2 10 0 10s-4-5 0-10zM13 21c-5 4-10 2-10 0s5-4 10 0z"/><path d="M17 35v9M33 11c4 3 4 6 0 9s-4 6 0 9M40 8c4 4 4 8 0 12s-4 8 0 12"/>',
    'rain': '<path d="M16 25c-6 8-8 11-8 14a8 8 0 0 0 16 0c0-3-2-6-8-14z"/><path d="m31 9 7 7-5 5-7-7zM27 7l-5-4-4 4 5 4M40 20l4 5-4 4-5-5"/><path d="M27 21c-3 0-5 1-7 3" stroke-dasharray="2 3"/>',
}
PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>'
CH = {
    'film': PLAY,
    'comic': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM4 12h16M13 4v8M9 12v8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    'listen': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    'picture': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    'paper': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
}
LABEL = {'film': ('Film', '影片'), 'comic': ('Comic', '漫畫'), 'listen': ('Audio', '聲音版'), 'picture': ('Infographic', '資訊圖'), 'paper': ('The paper', '原始論文')}


def esc(t):
    return html.escape(str(t), quote=True).replace('&#x27;', "'")


def zh(t):
    """中文 text: '~' in papers.json is a line-break mark."""
    return esc(t).replace('~', '&#8203;')


def both(en, z, tag='span', cls=''):
    c = f' class="{cls}"' if cls else ''
    return f'<{tag}{c} data-lang="en">{esc(en)}</{tag}><{tag}{c} data-lang="zh" lang="zh-Hant">{zh(z)}</{tag}>'


def b(d, tag='span', cls=''):
    return both(d['en'], d['zh'], tag, cls)


def load(root):
    items = json.loads((root / 'data/papers.json').read_text(encoding='utf-8'))['papers']
    for p in items:
        d = f'assets/research/{p["slug"]}/'
        p['dir'], p['page'] = d, f'research/{p["slug"]}.html'
        p['comics'] = []
        while (root / f'{d}comic-{len(p["comics"]) + 1}.jpg').exists():
            p['comics'].append(f'{d}comic-{len(p["comics"]) + 1}.jpg')
        p['has'] = [k for k, ok in [('film', p.get('film')), ('comic', p['comics']), ('listen', p.get('film')), ('picture', True)] if ok]
        p['still'] = d + ('poster.jpg' if p.get('film') else 'infographic-sm.jpg')
    return items


def icon(p):
    return f'<svg class="pp-ic" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{ICONS[p["icon"]]}</svg>'


def status(p):
    """What kind of publication this is. Always shown first."""
    return both('Preprint · not yet peer reviewed', '預印本｜尚未經同儕審查') if p.get('preprint') else both('Peer-reviewed article', '同儕審查論文')


def detail(p, k):
    return {'film': p.get('dur', ''), 'comic': str(len(p['comics'])), 'listen': p.get('dur', '')}.get(k, '')


def chips(p, base=''):
    """Links to the parts of the paper page, for the lists."""
    out = ''
    for k in p['has']:
        en, z = LABEL[k]
        n = {'film': p.get('dur'), 'comic': None}.get(k)
        out += f'<a class="pp-chip" href="{base}{p["page"]}#{k}">{CH[k]}{both(en, z)}' + (f'<span class="mono">{n}</span>' if n else '') + '</a>'
    return f'<div class="pp-chips">{out}</div>'


def peek(p, base='', cls=''):
    """Still picture that plays a short silent clip on hover or when it reaches the middle of the screen."""
    v = f'<video class="pk-v" data-src="{base}{p["dir"]}teaser.mp4" muted loop playsinline preload="none" tabindex="-1"></video>' if p.get('film') else ''
    ic = f'<span class="pk-ic">{icon(p)}</span>' if p.get('film') else ''
    d = f'<span class="pk-dur mono">{PLAY}{p["dur"]}</span>' if p.get('film') else ''
    return (f'<a class="pk{" " + cls if cls else ""}" href="{base}{p["page"]}" data-peek aria-label="{esc(p["title"])}">'
            f'<img src="{base}{p["still"]}" alt="" width="1280" height="720" loading="lazy" decoding="async">{v}{ic}{d}</a>')


# ---------------------------------------------------------------- lists
def pubs_html(papers):
    def li(p):
        auth = (f'<span data-lang="en">{p["authors"]}</span><span data-lang="zh" lang="zh-Hant">{p["authorsZh"]}</span>' if p.get('authorsZh') else p['authors'])
        kind = f'<span class="pp-kind{" pp-kind--pre" if p.get("preprint") else ""}">{status(p)}</span>'
        return (f'\n          <li class="pub pub--m reveal" id="ref-{p["ref"]}"><span class="pub-year"><span class="rn">[{p["ref"]}]</span><span>{p["year"]}</span></span>'
                f'\n            {peek(p)}'
                f'\n            <div class="pub-main"><p class="pub-hook"><a href="{p["page"]}"><span lang="en">{esc(p["title"])}</span> <span class="arr" aria-hidden="true">→</span></a></p>'
                f'\n            <p class="pub-auth">{auth}</p>{b(p["msg"], "p", "pub-msg")}{chips(p)}</div>'
                f'\n            <p class="pub-venue"><em>{esc(p["journal"])}</em>{esc(p["cite"])}{kind}</p></li>')
    main = [p for p in papers if p['ref'] <= 6]
    rest = [p for p in papers if p['ref'] > 6]
    return ('\n        <ol class="pubs">' + ''.join(li(p) for p in main) + '\n        </ol>'
            '\n        <h3 class="pubs-h">' + both('Preprints and earlier work', '預印本與較早的研究') + '</h3>'
            '\n        <ol class="pubs" start="7">' + ''.join(li(p) for p in rest) + '\n        </ol>\n        ')


def card_media(p):
    return f'<figure class="pj-media pj-media--film">{peek(p)}<span class="pj-pl mono" aria-hidden="true">Pl. {p["plate"]}</span></figure>'


def card_more(p):
    return b(p['msg'], 'p', 'pj-hook') + chips(p)


# ---------------------------------------------------------------- the page
def film_block(p):
    t = 'explainer film for the paper ' + esc(p['title'])
    yt = p.get('yt')
    acts = (f'<button type="button" class="vf-act vf-act--play" aria-label="Play with sound: {t}" data-aria-zh="有聲播放：論文說明影片，{esc(p["title"])}">{PLAY}{both("Play with sound", "有聲播放")}</button>')
    if yt:
        acts += (f'<a class="vf-act vf-act--yt" href="https://youtu.be/{yt}" target="_blank" rel="noopener noreferrer" aria-label="Watch on YouTube (opens a new tab): {t}" data-aria-zh="在 YouTube 觀看（另開新分頁）：論文說明影片，{esc(p["title"])}">{both("Watch on YouTube", "在 YouTube 觀看")} <span aria-hidden="true">↗</span></a>')
    else:
        acts += f'<span class="vf-act pp-soon">{both("Full film coming to YouTube", "完整影片即將在 YouTube 推出")}</span>'
    attr = f' data-yt="{yt}"' if yt else f' data-localfilm="{esc(p["local"])}"'
    return (f'<div class="vf{"" if yt else " vf--soon"}" id="film" data-vf{attr} data-poster="{p["dir"]}poster.jpg" data-title="{esc(p["title"])}">'
            f'<div class="vf-stage" aria-hidden="true"><img class="vf-poster" src="{p["dir"]}poster.jpg" alt="" width="1280" height="720" decoding="async">'
            f'<video class="vf-teaser" data-src="{p["dir"]}teaser.mp4" muted loop playsinline preload="none" tabindex="-1"></video></div>'
            '<span class="vf-shield" aria-hidden="true"><svg class="vf-btn" viewBox="0 0 120 120"><circle class="vf-ring" cx="60" cy="60" r="56"/><circle class="vf-disc" cx="60" cy="60" r="46"/><path class="vf-tri" d="M51 40v40l32-20z"/></svg></span>'
            f'<span class="vf-corner mono" aria-hidden="true"><i></i>{both("Preview · silent", "預覽｜無聲")}</span>'
            f'<div class="vf-acts">{acts}</div></div>'
            f'<div class="pp-listen" id="listen"><span class="pp-listen-t">{CH["listen"]}{both("Rather listen?", "想用聽的？")}</span>'
            f'<audio controls preload="none" src="{p["dir"]}audio.mp3" aria-label="Audio version of the {t}" data-aria-zh="聲音版：{esc(p["title"])}"></audio></div>')


def head(n, en, z, sub_en='', sub_zh=''):
    s = both(sub_en, sub_zh, 'p') if sub_en else ''
    return (f'\n        <div class="sec-head reveal"><div class="ruler mono" style="--c:var(--m{n * 2})" aria-hidden="true"><span class="sec">§&nbsp;{n}</span><span class="bars" data-on="{n * 2}"></span></div>'
            f'<div><h2>{both(en, z)}</h2>{s}</div></div>')


def sec(n, idn, en, z, body, sub_en='', sub_zh=''):
    return (f'\n    <section class="section pp-sec" id="{idn}" data-ch="{n * 2}" data-run-en="§ {n} · {esc(en)}" data-run-zh="§ {n} · {esc(z).replace("~", "")}">\n      <div class="wrap">'
            f'{head(n, en, z, sub_en, sub_zh)}{body}\n      </div>\n    </section>')


def zoom(src, wh, alt_en, alt_zh, cls='', small=None):
    pre = f'<source media="(max-width: 700px)" srcset="{small}">' if small else ''
    img = f'<img src="{src}" width="{wh[0]}" height="{wh[1]}" loading="lazy" decoding="async" alt="{esc(alt_en)}" data-alt-zh="{esc(alt_zh)}">'
    return (f'<button type="button" class="zm {cls}" aria-pressed="false" data-zm>{img}'
            f'<span class="zm-tip mono">{both("Zoom 2×", "放大 2 倍")}</span></button>')


def quiz(p):
    q = p['quiz']
    opts = ''.join(f'<button type="button" class="qz-o"{" data-ok" if i == q["a"] else ""}><span class="qz-m" aria-hidden="true"></span>{b(o)}</button>' for i, o in enumerate(q['o']))
    dots = ''
    if q.get('dots'):
        n, tot = q['dots']
        dots = '<div class="qz-dots" aria-hidden="true">' + ''.join(f'<i{" class=on" if i < n else ""}></i>' for i in range(tot)) + '</div>'
    return (f'\n        <div class="qz reveal" data-quiz><p class="qz-q">{b(q["q"])}</p><div class="qz-os">{opts}</div>'
            f'<div class="qz-r" aria-live="polite"><div class="qz-in">{dots}{b(q["r"], "p")}</div></div></div>')


STEPS = [('The question', '問題'), ('The clever bit', '巧妙的地方'), ('What we found', '發現了什麼'), ('Why it matters', '為什麼重要')]


def main_html(p, papers, size):
    """The publication leads. Film, comic, infographic, audio and quiz are supporting material and come after it."""
    auth = f'<span data-lang="en">{p["authors"]}</span><span data-lang="zh" lang="zh-Hant">{p.get("authorsZh") or p["authors"]}</span>'
    doi = p['url'].replace('https://doi.org/', 'doi:').replace('https://www.', '')
    fields = '<span class="x" aria-hidden="true">×</span>'.join(f'<span>{both(e, z)}</span>' for e, z in zip(p['fields']['en'], p['fields']['zh']))
    if p.get('fig'):
        w, h = size(p['fig'][0])
        side = (f'<figure class="pp-fig"><img src="{p["fig"][0]}" width="{w}" height="{h}" decoding="async" alt="{esc(p["fig"][1])}" data-alt-zh="{esc(p["fig"][2])}">'
                f'<figcaption>{both("Figure from the research", "來自這項研究的圖")}</figcaption></figure>')
    else:
        w, h = size(p['dir'] + 'infographic-sm.jpg')
        side = (f'<figure class="pp-fig"><img src="{p["dir"]}infographic-sm.jpg" width="{w}" height="{h}" decoding="async" alt="{esc(p["pic"]["en"])}" data-alt-zh="{esc(p["pic"]["zh"])}">'
                f'<figcaption>{both("Infographic made from the paper", "依論文製作的資訊圖")}</figcaption></figure>')
    s = (f'\n    <section class="pp-hero" id="paper" data-ch="1" data-run-en="{esc(p["journal"])} {p["year"]}" data-run-zh="{esc(p["journal"])} {p["year"]}">\n      <div class="wrap">'
         f'\n        <p class="pp-back mono"><a href="index.html#ref-{p["ref"]}">← {both("Publications", "代表著作")}</a><a href="projects.html">{both("Projects", "專案")}</a></p>'
         f'\n        <div class="pp-grid"><div class="pp-copy"><p class="pp-ven"><span class="pp-kind{" pp-kind--pre" if p.get("preprint") else ""}">{status(p)}</span><b>{esc(p["journal"])}</b> <span>{esc(p["cite"])} ({p["year"]})</span></p>'
         f'\n          <h1 lang="en">{esc(p["title"])}</h1>'
         f'\n          <p class="pub-auth">{auth}</p>'
         f'\n          {b(p["msg"], "p", "lede")}'
         f'\n          <p class="pp-read"><a class="btn" href="{esc(p["url"])}" target="_blank" rel="noopener noreferrer">{both("Read the preprint" if p.get("preprint") else "Read the paper", "閱讀預印本" if p.get("preprint") else "閱讀論文")} <span class="arr" aria-hidden="true">↗</span></a> <span class="mono">{esc(doi)}</span></p>'
         f'\n          <p class="pp-fields">{fields}</p></div>'
         f'\n          <div class="pp-side">{side}</div></div>'
         '\n      </div>\n    </section>')
    n = 1
    facts = '<ul class="pp-facts reveal">' + ''.join(f'<li><b>{esc(f[0])}</b>{both(f[1], f[2])}</li>' for f in p['facts']) + '</ul>'
    steps = '<ol class="pp-steps">' + ''.join(f'<li class="reveal"><h3>{both(*STEPS[i])}</h3>{both(t[0], t[1], "p")}</li>' for i, t in enumerate(p['story'])) + '</ol>'
    s += sec(n, 'story', 'The study in brief', '研究摘要', '\n        ' + steps + facts)
    n += 1
    what = ('film, audio, comic and infographic' if p.get('film') else 'infographic', '影片、聲音、漫畫與資訊圖' if p.get('film') else '資訊圖')
    doors = ''.join(f'<a class="pp-door" href="#{k}">{CH[k]}<b>{both(*LABEL[k])}</b><small class="mono">' +
                    ({'film': p.get('dur', ''), 'listen': p.get('dur', ''), 'comic': both(f'{len(p["comics"])} pages', f'{len(p["comics"])} 頁'),
                      'picture': both('1 image', '1 張')}[k]) + '</small></a>' for k in p['has'])
    note = both(f'Supporting material to help you follow the study. The {what[0]} were made with Google Gemini Notebook from the paper, then checked against it. The paper is the record.' if p.get('film') else
                'Supporting material to help you follow the study. The infographic was made with Google Gemini Notebook from the paper, then checked against it. The paper is the record.',
                f'以下是幫助理解的輔助材料。{what[1]}以 Google Gemini Notebook 依論文製作，再與論文核對。一切以論文為準。', 'p', 'pp-made')
    body = '\n        ' + note
    if p.get('film'):
        body += f'<nav class="pp-doors" aria-label="Supporting material / 輔助材料">{doors}</nav><div class="pp-film">{film_block(p)}</div>'
    else:
        body += '<div class="reveal pp-film" id="picture">' + zoom(p['dir'] + 'infographic.jpg', size(p['dir'] + 'infographic.jpg'), p['pic']['en'], p['pic']['zh'], 'zm--pic') + '</div>'
    s += sec(n, 'explore', 'Understand the paper', '輔助理解', body)
    if p['comics']:
        n += 1
        tot = len(p['comics'])
        alts = p.get('comicAlt') or []
        pages = ''.join('<li>' + zoom(c, size(c), f'Comic, page {i + 1} of {tot}' + (': ' + alts[i][0] if i < len(alts) else ''),
                                      f'漫畫第 {i + 1} 頁，共 {tot} 頁' + ('：' + alts[i][1] if i < len(alts) else '')) + '</li>' for i, c in enumerate(p['comics']))
        s += sec(n, 'comic', 'The study as a comic', '漫畫版',
                 f'\n        <div class="cm reveal" data-comic><ol class="cm-t" tabindex="0" aria-label="Comic / 漫畫">{pages}</ol>'
                 f'<div class="cm-bar"><button type="button" class="cm-b" data-d="-1" aria-label="Previous page" data-aria-zh="上一頁">←</button><span class="cm-n mono" aria-live="polite">1 / {tot}</span>'
                 f'<button type="button" class="cm-b" data-d="1" aria-label="Next page" data-aria-zh="下一頁">→</button></div></div>',
                 'Swipe, or use the arrows. Click a page to zoom.', '漫畫文字為英文。左右滑動或按箭頭翻頁，點一下可放大。')
    if p.get('film'):
        n += 1
        s += sec(n, 'picture', 'Infographic', '資訊圖',
                 '\n        <div class="reveal">' + zoom(p['dir'] + 'infographic.jpg', size(p['dir'] + 'infographic.jpg'), p['pic']['en'], p['pic']['zh'], 'zm--pic') + '</div>')
    n += 1
    s += sec(n, 'guess', 'Test yourself', '考考你', quiz(p))
    i = papers.index(p)
    nxt = [papers[(i + k) % len(papers)] for k in (1, 2, 3)]
    s += ('\n    <section class="section pp-sec pp-next" aria-labelledby="next-h">\n      <div class="wrap"><h2 id="next-h">' + both('More publications', '更多論文') + '</h2><ul>' +
          ''.join(f'<li class="reveal">{peek(q)}<a class="pp-nl" href="{q["page"]}" lang="en">{esc(q["title"])}</a><p class="pp-nv mono">{esc(q["journal"])}, {q["year"]}</p></li>' for q in nxt) + '</ul>\n      </div>\n    </section>')
    return s


def deepen(s):
    """Root-relative markup -> one folder deeper (research/)."""
    return re.sub(r'\b(href|src|poster|data-src|data-poster|srcset)="(?!https?:|mailto:|tel:|#|data:|\.\./|")([^"]+)"', r'\1="../\2"', s)


def page(p, papers, shell, size):
    """Full source page before the head / JSON-LD blocks are filled. shell = projects.html."""
    top = shell[shell.index('<body'):shell.index('<main')].replace(' aria-current="page"', '')
    top = re.sub(r'(id="running-head"[^>]*data-en=")[^"]*(" data-zh=")[^"]*(">)[^<]*', lambda m: m.group(1) + 'Research' + m.group(2) + '研究' + m.group(3) + 'Research', top)
    end = shell[shell.index('</main>'):]
    hd = shell[:shell.index('<body')]
    hd = re.sub(r'<!-- build:head -->.*?<!-- /build:head -->', '<!-- build:head --><!-- /build:head -->', hd, flags=re.S)
    hd = re.sub(r'<!-- build:jsonld -->.*?<!-- /build:jsonld -->', '<!-- build:jsonld --><!-- /build:jsonld -->', hd, flags=re.S)
    hd = re.sub(r'<html\b[^>]*>', '<html lang="en" data-reading="en" data-theme="amber" data-root="../" class="no-js">', hd, count=1)
    hd = hd.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Generated by tools/build.py from data/papers.json. Do not edit: change the data and run the build. -->', 1)
    return deepen(hd + top + '<main id="main">' + main_html(p, papers, size) + '\n  ' + end)
