# Instructions for AI agents

Before any change in this repository, read `README_AI.md` (binding rules: how to add talks,
blog posts, publications, projects, collaborators and videos; writing, colour, image, video
and 中文 line-break rules; self-check). Then run `python tools/build.py` and make sure it ends
with "OK, all checks passed." Never edit generated files (`zh/`, redirect stubs, `sitemap.xml`,
`llms*.txt`, text between `<!-- build:... -->` markers). Do not commit or push unless asked.

Old addresses must keep working forever: never rename, move or delete a published page or blog post
without a redirect (`data/site.json` "redirects"); never remove lines from `data/permanent-urls.txt`;
blog slugs never change. The build fails if any listed URL stops working.
