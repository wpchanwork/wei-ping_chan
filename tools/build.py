"""Rebuild everything generated on the site. Run after any content edit:

    python tools/build.py

1. build_seo.py   static copies of JS-rendered content, blog JSON-LD,
                  blog sitemap entries, llms.txt, llms-full.txt
2. build_i18n.py  zh/ and es/ pages, hreflang, site sitemap entries,
                  localized JSON-LD and FAQPage data
Standard library only.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build_seo  # noqa: E402
import build_i18n  # noqa: E402

if __name__ == '__main__':
    build_seo.main()
    build_i18n.main()
