# Deploying BizFlow (free tier: Neon + Render + Vercel)

**Before you start:** make sure `server/prisma/migrations/` is committed. Generate it once locally with
`cd server && npx prisma migrate dev --name init` (after all schema changes are in), then `git add` it.
The Docker entrypoint runs `prisma migrate deploy` when migrations exist, and falls back to `prisma db push` if not.

## 1. Database: Neon
1. Create a project at neon.tech and copy the **direct (non-pooled)** connection string.
2. Keep `?sslmode=require` at the end. This is your `DATABASE_URL`.

## 2. API: Render
1. Push the repo to GitHub.
2. Render → **New → Blueprint** → pick the repo (it reads `render.yaml`), or create a Web Service manually: runtime *Docker*, root directory `server`.
3. Set `DATABASE_URL` (from Neon) and `CLIENT_URL` (your Vercel URL; you can fill it in after step 3 and redeploy). `JWT_SECRET` is generated for you.
4. Deploy. Check `https://YOUR-API.onrender.com/api/health` and the interactive docs at `/api/docs`.
5. Load the demo data: Render dashboard → your service → **Shell** → `npm run seed:prod`.

## 3. Frontend: Vercel
1. Edit `client/vercel.json` and replace both `YOUR-API.onrender.com` with your Render hostname. Commit and push.
2. Vercel → **Add New Project** → import the repo → **Root Directory: `client`** (Framework: Vite is auto-detected).
3. Leave `VITE_API_URL` **unset**. The rewrites in `vercel.json` proxy `/api` to Render, so the browser only talks to your Vercel domain and the login cookie stays first-party (this avoids third-party-cookie blocking in Safari/Chrome).
4. Deploy, then put the Vercel URL into Render's `CLIENT_URL` and redeploy the API.

## Real emails (verification + password reset)
Add these in Render → your service → **Environment** (and in `server/.env` locally). Example with Gmail:
`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=you@gmail.com`, `SMTP_PASS=<16-letter app password>`, `MAIL_FROM="BizFlow <you@gmail.com>"`.
Create the app password at myaccount.google.com/apppasswords (needs 2-Step Verification). Without SMTP settings, links are printed in the API logs, and `AUTO_VERIFY=true` makes sign-up instant (demo mode).

## Hiding the demo buttons
Vercel → your project → Settings → Environment Variables → add `VITE_SHOW_DEMO` = `false`, then redeploy. (Locally: put it in `client/.env`.) To remove the sample data as well, delete the demo business and users from your database.

## Notes
- Render's free tier sleeps after ~15 minutes idle; the first request can take ~30-60 s. Mention it in your README or ping `/api/health` before demos.
- Vercel rewrites proxy HTTP only, so Socket.IO falls back to long-polling in this setup. Live notifications still work.
- Email: verification links print to the API logs. For real email, replace `server/src/lib/mail.ts` with Resend/Postmark (one function). For a public demo, use the seeded accounts instead.
- Secrets live only in Render's environment variables; `.env` is git-ignored.
