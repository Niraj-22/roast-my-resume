# Search setup (SEO)

What the site already does, and the few things only you can do.

## Already built in

- A title, description and canonical address for the home page, and a sitemap at `/sitemap.xml`.
- A preview image and card tags, so links look right on LinkedIn, WhatsApp, X and Slack.
- Structured data (`WebApplication`, with you as the author) so search engines understand what the site is.
- Shared roast cards are marked `noindex`, so people's roasts never show up in search. `robots.txt` deliberately does **not** block them, because blocking would also break the LinkedIn and WhatsApp previews.
- A text fallback for crawlers that don't run JavaScript.

## Your steps

### 1. Tell Google about the site (10 minutes)
1. Go to search.google.com/search-console and sign in.
2. **Add property**, choose **URL prefix**, and enter your site address (for example `https://roast-my-resume-nc.vercel.app/`).
3. Choose the **HTML tag** verification method. It shows a tag containing `content="..."`. Copy only the long value inside the quotes.
4. Put the tag in `frontend/index.html`, next to the other `<meta>` tags in `<head>`, then commit and push. (The `GOOGLE_SITE_VERIFICATION` environment variable also works, but it needs the variable set before a redeploy, which is easy to get wrong.)
5. Wait for the deploy to finish, then press **Verify** in Search Console.
6. In Search Console, open **Sitemaps** and submit `sitemap.xml`.
7. Open **URL Inspection**, paste your home page address and press **Request indexing**.

Pages usually show up within a few days. Nothing can make it instant.

### 2. Check your previews
- LinkedIn: linkedin.com/post-inspector, paste the home page and a shared card.
- Anything that shows "no image": press the inspector's refresh button, because these tools cache.

### 3. A custom domain (optional, later)
A short domain of your own looks better on a resume and ranks more steadily than a `vercel.app` address. After you add one in Vercel (Settings, Domains):
- Set `SITE_URL` to `https://your-domain` in Vercel's environment variables (Production), and redeploy. That one setting updates the canonical address, preview tags, sitemap and robots file.
- Add the new address to Search Console as a separate property.

## Honest expectations
- A new `vercel.app` site won't rank for broad searches like "resume feedback", which are dominated by big sites. What it can do is show up when someone searches for its own name, and look good when you share it.
- Search traffic is not the goal of a portfolio project. The goal is that a recruiter who opens your link sees something polished. Link previews matter far more than ranking.
