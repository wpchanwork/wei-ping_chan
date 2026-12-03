/* ============================================================
   Blog post registry (source of truth for the post list).
   Read by every page in blog/ at runtime ("More posts", 中文 tab
   title) and by tools/build.py, which writes the static lists in
   blog.html and index.html (Latest posts), the BlogPosting JSON-LD,
   sitemap.xml and llms*.txt.

   To publish a new post: follow README_AI.md, section "Add a blog
   post". Newest first. Paths (cover, url) are relative to the site
   root. Optional field: mark (1 to 11), the card's channel colour.
   ============================================================ */

window.BLOG_POSTS = [
  {
    slug: 'when-success-becomes-a-constraint',
    url: 'blog/when-success-becomes-a-constraint.html',
    date: '2026-12-01',
    cover: 'imgs/web/blog-taiwan-semiconductor-cover.jpg',
    coverPosition: '70% 40%',
    mark: 2,
    tags: ['Taiwan', 'Industry', 'Education'],
    title: {
      en: 'When Success Becomes a Constraint: What TSMC Reveals About Industrial Success and Global Opportunity',
      zh: '當成功成為限制：\u200b從台積電看\u200b產業成功的悖論\u200b與全球機會'
    },
    excerpt: {
      en: 'Taiwan’s semiconductor success created the capital, talent, and know-how to build new industries, yet it may also weaken the incentive to explore. For the rest of the world, that constraint could be an opportunity.',
      zh: '半導體產業的成功，讓台灣累積了發展新產業所需的資本、人才與技術，卻也可能讓這些資源失去探索的誘因。對世界而言，這樣的限制也可能是一個機會。'
    }
  },
  {
    slug: 'will-ai-destroy-humanity',
    url: 'blog/will-ai-destroy-humanity.html',
    date: '2026-10-08',
    cover: 'imgs/web/blog-ai-humanity-ruins.jpg',
    coverPosition: '60% 30%',
    mark: 6,
    coauthors: [{ name: 'Han-Ting Yang', nameZh: '楊涵婷' }],
    tags: ['AI', 'Society', 'Ethics'],
    title: {
      en: 'Will AI Destroy Humanity?',
      zh: 'AI 會毀滅人類嗎？'
    },
    excerpt: {
      en: 'The debate over whether AI could destroy humanity usually asks what AI might want. I think the missing variable is war: the capabilities we choose to teach it, and the lines we let slip when we are afraid.',
      zh: '討論 AI 會不會毀滅人類時，我們常問 AI 想要什麼。但其實被漏掉的變數是戰爭：我們主動教給它的能力，以及我們在恐懼中一步步退後的底線。'
    }
  },
  {
    slug: 'what-if-research-and-learning-no-longer-revolve-around-universities',
    url: 'blog/what-if-research-and-learning-no-longer-revolve-around-universities.html',
    date: '2026-10-01',
    cover: 'imgs/web/blog-universities-cover.jpg',
    coverPosition: '42% 30%',
    mark: 10,
    tags: ['Education', 'AI', 'Research'],
    title: {
      en: 'What If Research and Learning No Longer Revolve Around Universities?',
      zh: '如果研究與學習\u200b不再以大學為中心'
    },
    excerpt: {
      en: 'A conversation about how companies acquire new capabilities led me to a bigger question: as AI, startups, and new forms of education spread research and learning beyond campus, what role is left for universities?',
      zh: '從一段關於企業如何取得新技術能力的對話出發：當 AI、新創與新型教育讓研究與學習逐漸走出校園，大學還會扮演什麼角色？'
    }
  }
];

/* Tag labels shown when the reader switches to Chinese. */
window.BLOG_TAG_ZH = {
  'Education': '教育',
  'AI': 'AI',
  'Research': '研究',
  'Society': '社會',
  'Ethics': '倫理',
  'Taiwan': '台灣',
  'Industry': '產業'
};

/* Shared helpers ------------------------------------------------ */
window.BlogLang = (function () {
  const KEY = 'wpc-blog-lang';
  const valid = l => l === 'en' || l === 'zh';
  return {
    // ?lang= in the URL wins, then the reader's last choice, then English.
    get() {
      const q = new URLSearchParams(location.search).get('lang');
      if (valid(q)) return q;
      const p = document.documentElement.getAttribute('data-page-lang');   // zh/ copies read 中文 by default
      if (valid(p)) return p;
      try { const s = localStorage.getItem(KEY); if (valid(s)) return s; } catch (e) {}
      return 'en';
    },
    set(lang) {
      try { localStorage.setItem(KEY, lang); } catch (e) {}
      const u = new URL(location.href);
      const p = document.documentElement.getAttribute('data-page-lang') === 'zh' ? 'zh' : 'en';
      if (lang === p) u.searchParams.delete('lang'); else u.searchParams.set('lang', lang);
      history.replaceState(null, '', u);
    },
    formatDate(iso, lang) {
      const d = new Date(iso + 'T00:00:00');
      return lang === 'zh'
        ? d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'
        : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    },
    tag(t, lang) { return lang === 'zh' ? (window.BLOG_TAG_ZH[t] || t) : t; }
  };
})();
