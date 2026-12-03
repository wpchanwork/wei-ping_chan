"""Static HTML for the Talks cards (index.html, #talks).

A line-by-line Python port of renderTalk() in assets/js/main.js, so crawlers and
readers without JavaScript get exactly the markup the script renders. Keep the
two in step: when you change the card markup in main.js, change it here too.
tools/build.py fails if a talk uses a feature this port does not support.
Standard library only.
"""
import datetime
import re

MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
WD = {'en': ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 'zh': ['日', '一', '二', '三', '四', '五', '六']}
TALK_UI = {
    'tag': {'team': {'en': 'Team Talk', 'zh': '團隊演講'}, 'public': {'en': 'Public Talk', 'zh': '公開演講'}, 'invited': {'en': 'Invited Talk', 'zh': '受邀演講'}},
    'langName': {'en': {'en': 'English', 'zh': '英語'}, 'zh': {'en': 'Mandarin', 'zh': '華語'}, 'mix': {'en': 'Mandarin and English (mixed)', 'zh': '中英夾雜'}},
    'rec': {'en': 'Recording', 'zh': '有錄影'}, 'norec': {'en': 'No recording', 'zh': '無錄影'},
    'poster': {'en': 'Poster', 'zh': '海報'}, 'photos': {'en': 'Photos', 'zh': '照片'},
    'shotChip': {'en': 'Event page', 'zh': '活動網頁'},
    'evlink': {'en': 'Event page', 'zh': '活動頁面'},
    'clip': {'en': 'Related clip', 'zh': '相關影片'},
}
TK_UI = {
    'leadPoster': {'en': 'Poster', 'zh': '海報'},
    'leadShot': {'en': 'Event page · screenshot', 'zh': '活動網頁截圖'},
    'leadSlide': {'en': 'Title slide', 'zh': '標題投影片'},
    'leadPhoto': {'en': 'Photo', 'zh': '照片'},
    'zoomHint': {'en': 'Zoom 2×', 'zh': '放大 2 倍'},
    'noLead': {'en': 'No poster', 'zh': '無海報'},
    'recLabel': {'en': 'Recording', 'zh': '錄影'},
    'playMini': {'en': 'Play', 'zh': '播放'},
    'ytLink': {'en': 'Watch on YouTube', 'zh': '在 YouTube 觀看'},
}
ARROW = ' <span aria-hidden="true">↗</span>'
ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>'
ICON_PLAY_S = ICON_PLAY
ICON_SPEECH = ('<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" '
               'stroke-width="1.3" stroke-linejoin="round"/><path d="M5 6.3h6M5 8.3h4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>')
ALLOWED = {'id', 'title', 'original', 'event', 'eventLink', 'date', 'time', 'sessions', 'tag', 'lang', 'speakers', 'speakersAffil',
           'video', 'videoTitle', 'clips', 'poster', 'posterWh', 'posterRatio', 'posterAlt', 'slide', 'eventShot', 'photos', 'videoUploadDate'}


def esc(s):
    s = '' if s is None else str(s)
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


def num(x):
    """JS number -> string for width/height (integers only in practice)."""
    x = float(x)
    return str(int(x)) if x == int(x) else repr(x)


def fixed(x, n=4):
    return f'{x:.{n}f}'


def both(m, cls=''):
    m = m or ''
    if isinstance(m, str):
        return esc(m)
    c = f' class="{cls}"' if cls else ''
    return (f'<span data-lang="en"{c}>{esc(m.get("en") or "")}</span>'
            f'<span data-lang="zh" lang="zh-Hant"{c}>{esc(m.get("zh") or m.get("en") or "")}</span>')


def yt_id(u):
    u = str(u or '')
    m = re.search(r'(?:youtu\.be/|[?&]v=|/embed/|/shorts/)([\w-]{11})', u)
    if m:
        return m.group(1)
    return u if re.fullmatch(r'[\w-]{11}', u) else ''


def talk_date(d, time=None):
    p = str(d or '').split('-')
    if not p[0]:
        return {'en': '', 'zh': ''}
    y = p[0]
    mo = int(p[1]) if len(p) > 1 and p[1] else 0
    dd = int(p[2]) if len(p) > 2 and p[2] else 0
    r = {'en': (MON[mo - 1] + ' ' if mo else '') + (f'{dd}, ' if dd else '') + y,
         'zh': y + '&nbsp;年' + (f' {mo}&nbsp;月' if mo else '') + (f' {dd}&nbsp;日' if dd else '')}
    if time and dd:
        w = (datetime.date(int(y), mo, dd).weekday() + 1) % 7      # JS getUTCDay: Sunday = 0
        r['en'] += ' (' + WD['en'][w] + ') · ' + esc(time)
        r['zh'] += '（' + WD['zh'][w] + '）' + esc(time)
    return r


def talk_state(t):
    if t.get('video'):
        return 'c' if (t.get('poster') or t.get('slide')) else 'a'
    return 'b' if (t.get('poster') or t.get('eventShot') or t.get('photos')) else 'x'


def ratio_of(wh, s, dflt):
    if wh and wh[0] and wh[1]:
        return wh[0] / wh[1]
    if s:
        m = str(s).split('/')
        if len(m) == 2 and float(m[1]):
            return float(m[0]) / float(m[1])
    return dflt


def tk_lead(t, ttl, asset):
    ph = t.get('photos') or []
    L = None
    if t.get('poster'):
        pa = t.get('posterAlt') or {}
        L = {'cls': 'poster', 'src': t['poster'], 'wh': t.get('posterWh'), 'r': ratio_of(t.get('posterWh'), t.get('posterRatio'), .8),
             'alt': {'en': pa.get('en') or ('Poster for the talk ' + ttl['en']), 'zh': pa.get('zh') or ('「' + (ttl.get('zh') or ttl['en']) + '」演講海報')},
             'cap': TK_UI['leadPoster'], 'aria': {'en': 'Poster, zooms 2× on hover, focus or tap', 'zh': '海報，滑過、聚焦或點一下放大 2 倍'}}
    elif t.get('slide') and t['slide'].get('src'):
        sa = t['slide'].get('alt') or {}
        L = {'cls': 'slide', 'src': t['slide']['src'], 'wh': t['slide'].get('wh'), 'r': ratio_of(t['slide'].get('wh'), None, 4 / 3),
             'alt': {'en': sa.get('en') or ('Title slide of the talk ' + ttl['en']), 'zh': sa.get('zh') or ('「' + (ttl.get('zh') or ttl['en']) + '」標題投影片')},
             'cap': TK_UI['leadSlide'], 'aria': {'en': 'Title slide, zooms 2× on hover, focus or tap', 'zh': '標題投影片，滑過、聚焦或點一下放大 2 倍'}}
    elif t.get('eventShot') and t['eventShot'].get('src'):
        sa = t['eventShot'].get('alt') or {}
        L = {'cls': 'shot', 'src': t['eventShot']['src'], 'wh': t['eventShot'].get('wh'), 'r': ratio_of(t['eventShot'].get('wh'), None, 1.6),
             'alt': {'en': sa.get('en') or ttl['en'], 'zh': sa.get('zh') or ttl.get('zh') or ttl['en']},
             'cap': TK_UI['leadShot'], 'aria': {'en': 'Event page screenshot, zooms 2× on hover, focus or tap', 'zh': '活動網頁截圖，滑過、聚焦或點一下放大 2 倍'}}
    elif ph:
        p = ph[0]
        cap = p.get('cap') or {}
        alt = p.get('alt') or {}
        c_en = cap.get('en') or ttl['en']
        c_zh = cap.get('zh') or ttl.get('zh') or ttl['en']
        L = {'cls': 'photo', 'src': p['src'], 'wh': p.get('wh'), 'r': ratio_of(p.get('wh'), None, 4 / 3),
             'alt': {'en': alt.get('en') or c_en, 'zh': alt.get('zh') or c_zh}, 'cap': TK_UI['leadPhoto'],
             'aria': {'en': 'Photo, zooms 2× on hover, focus or tap', 'zh': '照片，滑過、聚焦或點一下放大 2 倍'}, 'usedPhoto': True}
    if not L:
        return {'usedPhoto': False, 'html': '<div class="tk-lead tk-lead--none"><span class="tk-lead-box"><span class="tk-lead-empty">' + both(TK_UI['noLead']) +
                '</span></span><span class="tk-lead-cap mono" aria-hidden="true">&nbsp;</span></div>'}
    wh = L['wh']
    return {'usedPhoto': bool(L.get('usedPhoto')), 'html':
            '<div class="tk-lead tk-lead--' + L['cls'] + '" style="--ir:' + fixed(max(L['r'], .8)) + '">' +
            '<span class="tk-lead-box" tabindex="0" role="img" data-zoom="in"' +
            ' aria-label="' + esc(L['aria']['en'] + ': ' + L['alt']['en']) + '" data-aria-zh="' + esc(L['aria']['zh'] + '：' + L['alt']['zh']) + '">' +
            '<img src="' + esc(asset(L['src'])) + '" alt="' + esc(L['alt']['en']) + '" data-alt-zh="' + esc(L['alt']['zh']) + '"' +
            (' width="' + num(wh[0]) + '" height="' + num(wh[1]) + '"' if wh else '') + ' loading="lazy" decoding="async"></span>' +
            '<span class="tk-lead-cap mono" aria-hidden="true">' + both(L['cap']) + '<span class="tk-zh-hint">' + both(TK_UI['zoomHint']) + '</span></span></div>'}


def tk_mini_video(vid, title):
    i = esc(vid)
    return ('<figure class="tk-vfig"><div class="vf vf--yt vf--mini" data-vf data-yt="' + i + '" data-title="' + esc(title) + '">' +
            '<div class="vf-stage" aria-hidden="true">' +
            '<span class="vf-fallback"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" stroke-opacity=".16">'
            '<path d="M0 22.5h160M0 45h160M0 67.5h160M40 0v90M80 0v90M120 0v90"/></g><circle cx="80" cy="45" r="26" fill="currentColor" fill-opacity=".1"/></svg></span>' +
            '<img class="vf-poster yt-thumb" src="https://i.ytimg.com/vi/' + i + '/hqdefault.jpg" data-fallback="https://i.ytimg.com/vi/' + i +
            '/mqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
            '</div>' +
            '<div class="vf-acts">' +
            '<a class="vf-tile" href="https://youtu.be/' + i + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc('Watch on YouTube (opens a new tab): ' + title) +
            '" data-aria-zh="' + esc('在 YouTube 觀看（另開新分頁）：' + title) + '">' +
            '<span class="vf-tile-yt mono" aria-hidden="true">YouTube ↗</span></a>' +
            '<button type="button" class="vf-act vf-act--play vf-act--mini" aria-label="' + esc('Play with sound here: ' + title) + '" data-aria-zh="' +
            esc('在此有聲播放：' + title) + '">' + ICON_PLAY_S + both(TK_UI['playMini']) + '</button>' +
            '</div></div></figure>')


def tk_thumb(p, k, ttl, asset):
    cap = p.get('cap') or {}
    alt = p.get('alt') or {}
    c_en = cap.get('en') or (ttl['en'] + ' · ' + TALK_UI['photos']['en'] + ' ' + str(k + 1))
    c_zh = cap.get('zh') or ((ttl.get('zh') or ttl['en']) + ' · ' + TALK_UI['photos']['zh'] + ' ' + str(k + 1))
    a_en = alt.get('en') or c_en
    a_zh = alt.get('zh') or c_zh
    r = ratio_of(p.get('wh'), None, 4 / 3)
    l_en = c_en + ('. ' + a_en if a_en != c_en else '')
    l_zh = c_zh + ('。' + a_zh if a_zh != c_zh else '')
    wh = p.get('wh')
    return ('<span class="tk-thumb" tabindex="0" role="img" data-zoom style="--r:' + fixed(r) + '"' +
            ' aria-label="' + esc(l_en) + '" data-aria-zh="' + esc(l_zh) + '">' +
            '<img src="' + esc(asset(p['src'])) + '" alt="' + esc(a_en) + '" data-alt-zh="' + esc(a_zh) + '"' +
            (' width="' + num(wh[0]) + '" height="' + num(wh[1]) + '"' if wh else '') + ' loading="lazy" decoding="async"></span>')


def render_talk(t, asset):
    bad = set(t) - ALLOWED
    if t.get('kind') == 'video':
        raise ValueError('talk kind "video" is only rendered by main.js; the static build does not support it')
    if bad:
        raise ValueError('unknown talk field(s) %s in %s' % (sorted(bad), t.get('id') or t.get('title')))
    st = talk_state(t)
    d = talk_date(t.get('date'), t.get('time'))
    ttl = t.get('title') or {'en': 'Untitled', 'zh': '未命名'}
    vid = yt_id(t.get('video'))
    lead = tk_lead(t, ttl, asset)
    ph = t.get('photos') or []
    off = 1 if lead['usedPhoto'] else 0
    thumbs = [tk_thumb(p, k + off, ttl, asset) for k, p in enumerate(ph[off:])]
    strip = ''
    if vid:
        strip += tk_mini_video(vid, ttl['en'])
    elif t.get('video'):
        strip += ('<a class="tk-vph" href="' + esc(t['video']) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc('Watch the talk (opens a new tab): ' + ttl['en']) +
                  '" data-aria-zh="' + esc('觀看演講（另開新分頁）：' + (ttl.get('zh') or ttl['en'])) + '">' + ICON_PLAY + '</a>')
    photo_row = ''
    if thumbs:
        if vid:
            photo_row = '<div class="tk-strip tk-strip--photos"><div class="tk-thumbs">' + ''.join(thumbs) + '</div></div>'
        else:
            strip += '<div class="tk-thumbs">' + ''.join(thumbs) + '</div>'
    tag = TALK_UI['tag'].get(t.get('tag'))
    langs = t.get('lang') or []
    langs = langs if isinstance(langs, list) else [langs]
    lns = [TALK_UI['langName'][k] for k in langs if k in TALK_UI['langName']]
    ln = {'en': ', '.join(x['en'] for x in lns), 'zh': '、'.join(x['zh'] for x in lns)} if lns else None
    sess = ''
    if t.get('sessions'):
        items = []
        for x in t['sessions']:
            p = str(x.get('date') or '').split('-')
            md = (str(int(p[1])) + '/' + str(int(p[2]))) if len(p) > 1 and p[1] else ''
            items.append('<li><b class="mono">' + md + '</b>' + ('<span class="mono">' + esc(x['time']) + '</span>' if x.get('time') else '') + both(x.get('place')) + '</li>')
        sess = '<ul class="tk-sess">' + ''.join(items) + '</ul>'
    evl = t.get('eventLink')
    if evl:
        evl = {'en': evl, 'zh': evl} if isinstance(evl, str) else evl
    orig = ''
    o = t.get('original')
    if o and ttl.get(o) and o != 'en':
        orig = '<p class="tk-orig" data-lang="en" lang="zh-Hant">' + esc(ttl[o]) + '</p>'
    spk = ''
    if t.get('speakers'):
        names = []
        for n in t['speakers']:
            names.append('<b>' + both({'en': n, 'zh': '詹偉平'}) + '</b>' if re.search(r'Wei-?Ping\s+Chan', n, re.I) else esc(n))
        spk = '<p class="tk-spk">' + ' · '.join(names) + ('<span>' + both(t['speakersAffil']) + '</span>' if t.get('speakersAffil') else '') + '</p>'
    links = []
    if t.get('video'):
        links.append('<a class="tk-link tk-link--watch" href="' + esc(t['video']) + '" target="_blank" rel="noopener noreferrer">' +
                     both(TK_UI['ytLink'] if vid else {'en': 'Watch the talk', 'zh': '觀看演講'}) + ARROW + '</a>')
    if evl:
        links.append('<a class="tk-link" href="' + esc(evl['en']) + '"' + (' data-href-zh="' + esc(evl['zh']) + '"' if evl.get('zh') and evl['zh'] != evl['en'] else '') +
                     ' target="_blank" rel="noopener noreferrer">' + both(TALK_UI['evlink']) + ARROW + '</a>')
    for c in t.get('clips') or []:
        links.append('<a class="tk-link" href="' + esc(c['id']) + '" target="_blank" rel="noopener noreferrer">' + both(c.get('label') or TALK_UI['clip']) + ARROW + '</a>')
    chips = ('<span class="tk-chip ' + ('rec' if t.get('video') else 'norec') + '">' + both(TALK_UI['rec'] if t.get('video') else TALK_UI['norec']) + '</span>' +
             ('<span class="tk-chip">' + both(TALK_UI['poster']) + '</span>' if t.get('poster') else '') +
             ('<span class="tk-chip">' + both(TALK_UI['shotChip']) + '</span>' if t.get('eventShot') else '') +
             ('<span class="tk-chip">' + both(TALK_UI['photos']) + ' ' + str(len(ph)) + '</span>' if ph else ''))
    foot = ''
    if strip or links:
        foot = ('<div class="tk-foot">' + ('<div class="tk-strip">' + strip + '</div>' if strip else '') +
                ('<p class="tk-links">' + ('<span class="tk-links-h mono">' + both(TK_UI['recLabel']) + '</span>' if vid else '') + ''.join(links) + '</p>' if links else '') +
                photo_row + '</div>')
    return ('<article class="tk tk--card reveal in" data-state="' + st + '"' + (' id="' + esc(t['id']) + '"' if t.get('id') else '') + '>' +
            lead['html'] +
            '<div class="tk-body">' +
            '<p class="tk-meta mono">' + ('<span class="tk-tag">' + both(tag) + '</span>' if tag else '') + '<time datetime="' + esc(t.get('date') or '') +
            '"><span data-lang="en">' + d['en'] + '</span><span data-lang="zh" lang="zh-Hant">' + d['zh'] + '</span></time></p>' +
            '<h3>' + both(ttl) + '</h3>' + orig +
            ('<p class="tk-event">' + both(t['event']) + '</p>' if t.get('event') else '') + sess +
            ('<p class="tk-lang">' + ICON_SPEECH + '<span data-lang="en">Language: ' + ln['en'] + '</span><span data-lang="zh" lang="zh-Hant">語言：' + ln['zh'] + '</span></p>' if ln else '') +
            spk +
            '<p class="tk-chips">' + chips + '</p>' +
            '</div>' + foot + '</article>')


def sort_talks(talks):
    """Newest first by date string; ties keep the file order (same as main.js)."""
    idx = list(enumerate(talks))
    idx.sort(key=lambda x: x[0])
    idx.sort(key=lambda x: str(x[1].get('date') or ''), reverse=True)
    return [t for _, t in idx]


def render_all(talks, asset=lambda p: p):
    return ''.join(render_talk(t, asset) for t in sort_talks(talks))
