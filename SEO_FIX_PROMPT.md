You are working on my Solarpunk community website. Its repository is attached to this session (if it is not, tell me first and stop). The live site is: [PASTE LIVE URL HERE]

Context: I ran a Seobility SEO crawl on my other website, AIFA NOW (aifa.now/en). This Solarpunk site was built the same way, so I expect the same problems. Find and fix them here.

Seobility results for AIFA NOW:
- Technik & Meta: 97%
- Struktur: 75%
- Inhalt (content): 48%  <- weakest area
- 2 cases of pages competing with each other for the same keyword
- No correct redirect between the "www." subdomain and the root domain
- 14 pages competing because of identical link texts

Do the following, in this order:

1. Audit first, change nothing yet
   - Map every page/route in the codebase and its title, meta description, H1, canonical tag and main keyword.
   - List pages that target the same keyword (same or very similar title, H1 or focus term).
   - List every link text used for more than one destination ("Learn more", "Read more", "Mehr", "Click here", etc.).
   - Check the content: thin pages (under ~300 words), missing or duplicate meta descriptions, missing H1 or multiple H1s, missing image alt texts, duplicate text blocks across pages.
   - Check the live URL: does http://, https://, www. and non-www all end on ONE version with a single 301? Show the actual redirect chain (curl -I).
   - Also check: sitemap.xml, robots.txt, hreflang if the site has language versions (e.g. /en, /de), and canonical tags.

2. Show me the audit as a short table: problem, page(s), proposed fix. Then continue.

3. Fix what lives in the code
   - Keyword cannibalization: give each page one unique primary keyword, rewrite titles, H1s and meta descriptions so they no longer overlap. If two pages truly cover the same thing, merge them and 301 or canonical the weaker one.
   - Link texts: replace generic or identical anchor texts with descriptive ones that name the destination (e.g. "Join the Solarpunk community garden" instead of "Learn more").
   - Content: write unique meta descriptions (140 to 160 characters) for every page, ensure exactly one H1 per page, add alt texts, and flag thin pages with a suggestion of what to add. Write copy that sounds human, not like AI, and avoid the long dash character.
   - Add or fix canonical tags, sitemap.xml, robots.txt and hreflang where needed.
   - www vs. root redirect: fix it in code/config if the hosting config lives in the repo (e.g. vercel.json, netlify.toml, _redirects, nginx, middleware). If it is a DNS or hosting dashboard setting, give me exact click-by-click steps for my host instead.

4. Verify
   - Build the site and confirm nothing broke.
   - Re-check every fixed item and show before/after for titles, H1s and link texts.

5. Deliver
   - Commit on a new branch with clear commit messages and push it. Do not open a pull request unless I ask.
   - End with a short summary in bullet points: what was fixed, what I must do manually (with steps), and what to re-check in the next Seobility crawl.

Keep your answers short, use bullet points, and challenge me if something I asked for is a bad idea.
