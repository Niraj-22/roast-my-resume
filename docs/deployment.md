# Deploying Roast My Resume

Everything here is free. About 30 minutes. If any service asks for a credit card, stop and don't enter one.

You need three accounts: GitHub (done), Neon (the database) and Vercel (the website). Groq (the AI) you already have.

## How it fits together

```
visitor -> Vercel -> website   (the pages you see)
                  -> API       (FastAPI: roasts, sharing, voice)
                       |-> Neon   (stores score, headline and rate limits)
                       |-> Groq   (writes the roast, speaks it)
```

Nothing is deployed until step 4. Steps 1 to 3 only collect the pieces.

## 1. Neon (the database), about 5 minutes

1. Go to neon.com and sign up (GitHub login is easiest).
2. **New Project.** Name it `roast-my-resume`. Region: **AWS US East (N. Virginia) `aws-us-east-1`**. Pick this because Vercel's functions run in Washington D.C. by default, right next to it. The region can't be changed later.
3. On the project page click **Connect**. Switch **Connection pooling** ON, and copy the connection string. The host should contain `-pooler`. It looks like `postgresql://user:password@ep-something-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require`.
4. Keep that string somewhere private for step 3. It contains a password, so never paste it in chat, a file in the repo, or a screenshot.
5. Open **SQL Editor**, paste the entire contents of `backend/schema.sql`, and run it. You should see it succeed. This creates the two tables.

## 2. Groq (the AI)

1. console.groq.com, **Settings, Data Controls**: turn on **Zero Data Retention**. This is part of the privacy promise on the site.
2. Use the API key you already have, or create a second one named `production` at **API Keys**. A separate key lets you cancel the live site's key without touching your local one.
3. Check **Settings, Limits** for the real daily numbers. The site stops serving AI roasts politely when they run out.

## 3. Make two secrets

The IP secret scrambles visitors' addresses before they're counted. Make one by running this in any terminal and copying the output:

```
python -c "import secrets; print(secrets.token_hex(32))"
```

You now have five values. Don't lose them, because Vercel won't show them again after you save:

| Name | Value |
|---|---|
| `GROQ_API_KEY` | your key from step 2 |
| `DATABASE_URL` | the pooled string from step 1 |
| `IP_HASH_SECRET` | the random text you just made |
| `TRUST_PROXY` | `1` |
| `TTS_VOICE` | `troy` |

## 4. Vercel (the website)

1. vercel.com, sign up with GitHub. Choose the **Hobby** plan (free).
2. **Add New, Project**, pick `roast-my-resume`. If it isn't listed, click **Adjust GitHub App Permissions** and allow that repo.
3. On the configure screen:
   - **Framework Preset: Other.** The repo's `vercel.json` already describes the website and the API as two services.
   - Leave Root Directory and the build commands alone.
   - Open **Environment Variables** and add the five values from step 3. Tick **Production** only.
4. Click **Deploy**. The first build takes a few minutes.

**This is the one risky step.** Running the website and the API as one project is a beta feature, and I couldn't test it on this PC. If the build fails, copy the red error lines and send them to me. There's a fallback (two separate projects), covered at the end.

## 5. Check it works

Replace `YOUR-SITE` with the address Vercel gives you.

1. Open `https://YOUR-SITE/api/ready`. You want all five lines `true`:

   ```
   {"ai_key":true,"ip_secret":true,"visitor_ip":true,"assets":true,"database":true}
   ```

   Anything `false` tells you exactly what to fix: `ai_key` and `ip_secret` mean the variable is missing, `visitor_ip` means `TRUST_PROXY` isn't `1`, `assets` means the bundle lost its fonts, and `database` means the connection string is wrong or step 1.5 wasn't run. After changing a variable, go to **Deployments, the three dots, Redeploy**.
2. Open the site and press **Watch a sample roast**. It should speak.
3. On your phone, upload a real PDF. The first roast after a quiet spell is slower, because the server wakes up.
4. After a roast, **Share, Make this card public**, then open the link in a private window.
5. If the live site asks visitors to log in to Vercel, go to **Settings, Deployment Protection** and turn it off for Production. Crawlers and your recruiters need it public.
6. Paste a shared link into LinkedIn's Post Inspector (linkedin.com/post-inspector) and into a WhatsApp chat to see the preview. If it shows the wrong address, add the variable `PUBLIC_BASE_URL=https://YOUR-SITE` and redeploy.

## 6. After it's live

- Every push to `main` redeploys automatically.
- Put the live link and a screenshot in the README (still to write).
- Free limits: Groq about 100 AI requests a day, of which about 30 are roasts. Neon 1 GB and 100 compute hours a month. Vercel 4 CPU hours a month.

## If something goes wrong

| Symptom | Likely cause |
|---|---|
| Build fails on `services` | The beta isn't enabled for your account. Send me the error. Fallback below. |
| `/api/ready` shows `database: false` | Wrong string, or step 1.5 not run. If the error mentions `channel_binding`, delete `&channel_binding=require` from the string and redeploy. |
| Roast says "busy" straight away | Groq's daily limit is used up. It resets daily. |
| Share preview is an old image | LinkedIn and WhatsApp cache previews. Wait, or re-run the Post Inspector. |
| Voice is the browser's, not Troy's | The 6 voiced roasts of the day are used up. That's by design. |

**Fallback:** deploy the API and the website as two Vercel projects (Root Directory `backend` and `frontend`), and have the website forward `/api` and `/r` to the API's address. I'll set that up if the one-project route fails.
