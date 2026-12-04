# Put StudyMind online: step-by-step (Windows)

This guide takes StudyMind from your laptop to a real website that classmates can sign up for.
No server experience needed. Plan for about **2 hours** the first time. Everything below has a
free plan, so the starting cost is **₹0 a month**.

> Do the steps in order. Keep a Notepad file open called `studymind-secrets.txt` **outside** the
> project folder and paste every key and password into it as you go. Never put it on GitHub.

---

## What you're building

```
 Students' browsers
        │
        ▼
 Vercel (website, free) ─────────►  Render (Java API, free)
                                        │      │       │
                     Neon (Postgres + pgvector, free)  │       │
                     Cloudflare R2 (PDF files, free 10 GB)     │
                     Google Gemini (AI) · Brevo (emails) · Sentry (errors)
```

| Service | What it does | Free plan | When you'd pay |
|---|---|---|---|
| GitHub | stores your code, runs tests | free | never for this |
| Vercel | hosts the React website | free (Hobby) | not needed for a student project |
| Render | runs the Java backend (Docker) | 512 MB, sleeps after 15 idle min | ~$7/month for an always-on server |
| Neon | Postgres database with pgvector | 1 GB, sleeps when idle (wakes in under a second) | if you pass the storage limit |
| Cloudflare R2 | stores uploaded PDFs | 10 GB | past 10 GB |
| Google Gemini | AI answers, flashcards, quizzes | free tier with rate limits | paid tier, see step 5 |
| Brevo | sign-up and password-reset emails | 300 emails/day | past 300/day |
| Sentry | tells you when something crashes | free developer plan | not needed |
| Google Cloud | "Continue with Google" button | free | never for sign-in |

---

## Step 0. Install two programs (10 min)

1. **Git for Windows**: https://git-scm.com/download/win. Install with the default options.
2. **Docker Desktop** (only to run the demo locally): https://www.docker.com/products/docker-desktop/

Open **PowerShell** (Start menu → type "PowerShell") and check Git works:

```powershell
git --version
```

---

## Step 1. Put the code on GitHub (15 min)

1. Create an account at https://github.com/signup.
2. Click **+** (top right) → **New repository**. Name: `studymind`. Choose **Private**. Don't add a
   README (the project has one). Click **Create repository**.
3. Unzip `studymind-launch.zip` somewhere simple, like `C:\code\studymind`.
4. In PowerShell (replace `YOUR-USERNAME`):

```powershell
cd C:\code\studymind
git init
git add .
git commit -m "StudyMind launch version"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/studymind.git
git push -u origin main
```

A browser window asks you to sign in to GitHub the first time. After the push, open the repo on
GitHub and click the **Actions** tab: the **CI** workflow runs the tests and builds. A green tick
means everything compiles. From now on it runs every time you push.

> Check that no `.env` file was uploaded. The `.gitignore` file already blocks it.

---

## Step 2. Create the database on Neon (10 min)

1. Sign up at https://neon.com (use "Sign in with GitHub").
2. **Create project**: name `studymind`, Postgres version **16 or newer**, region **AWS Asia Pacific
   (Singapore)**, the closest to India.
3. On the project dashboard click **Connect**. Turn **Connection pooling off** (StudyMind's database
   migrations need a direct connection). You'll see something like:

   ```
   postgresql://neondb_owner:AbC123xyz@ep-cool-name-12345.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

4. Split it into three values for your secrets file:

   | Setting | Value (from the example above) |
   |---|---|
   | `DB_URL` | `jdbc:postgresql://ep-cool-name-12345.ap-southeast-1.aws.neon.tech/neondb?sslmode=require` |
   | `DB_USER` | `neondb_owner` |
   | `DB_PASSWORD` | `AbC123xyz` |

   `DB_URL` is: `jdbc:postgresql://` + everything after the `@`.

You don't need to create any tables. The backend creates them (and turns on pgvector) the first
time it starts.

---

## Step 3. Create file storage on Cloudflare R2 (15 min)

1. Sign up at https://dash.cloudflare.com/sign-up.
2. In the left menu open **R2 Object Storage**. Cloudflare may ask you to add a card to turn R2 on.
   You are **not charged** while you stay under 10 GB.
3. **Create bucket**: name `studymind-notes`, location **Automatic**. Leave it private.
4. Back on the R2 page, click **Manage API tokens** (or **API → Manage API tokens**) →
   **Create API token**:
   - Permissions: **Object Read & Write**
   - Specify bucket: **studymind-notes**
   - Click **Create**.
5. Copy these into your secrets file (the secret is shown only once):

   | Setting | Where |
   |---|---|
   | `S3_ACCESS_KEY` | Access Key ID |
   | `S3_SECRET_KEY` | Secret Access Key |
   | `S3_ENDPOINT` | the "S3 API" endpoint, like `https://1a2b3c...r2.cloudflarestorage.com` (without `/studymind-notes` at the end) |
   | `S3_BUCKET` | `studymind-notes` |

---

## Step 4. Set up emails with Brevo (10 min)

Render's free plan blocks normal email (SMTP), so StudyMind sends through Brevo's web API instead.

1. Sign up at https://www.brevo.com (free plan).
2. Add your sender: **Settings → Senders, domains & dedicated IPs → Senders → Add a sender**. Use your
   email address and click the confirmation link Brevo sends you.
3. Create an API key: **Settings → SMTP & API → API Keys → Generate a new API key**. Name it
   `studymind`. Copy it (it starts with `xkeysib-`).

   | Setting | Value |
   |---|---|
   | `BREVO_API_KEY` | the key |
   | `MAIL_FROM` | `StudyMind <the-email-you-verified@gmail.com>` |

> Emails from a Gmail address sent by Brevo sometimes land in spam. That's fine for a beta (tell
> testers to check spam). For a bigger launch, buy a domain (a `.in` domain is about ₹700/year),
> add it in Brevo under **Domains**, and send from `no-reply@yourdomain.in`.

---

## Step 5. Get a Gemini AI key (5 min)

1. Go to https://aistudio.google.com/apikey and click **Create API key**.
2. Save it as `AI_API_KEY`.

**Important for a public launch:** on Gemini's **free tier, Google may use what you send to improve
its products**. That includes parts of students' notes. The Privacy page already says so. Before
inviting people beyond your beta testers, switch the key's project to the **paid tier** (in AI
Studio, **Set up billing** next to the key), where Google doesn't use the data. Then:

- In Google Cloud Console → **Billing → Budgets & alerts**, create a budget of ₹500 with email alerts.
- StudyMind limits each student to 40 AI actions a day (`LIMIT_AI_PER_DAY`), so one person can't run
  up your bill. A typical chat answer or quiz costs well under ₹1 with `gemini-2.5-flash`.
- Check the current prices at https://ai.google.dev/gemini-api/docs/pricing.

---

## Step 6. Deploy the backend on Render (20 min)

1. Sign up at https://render.com with **GitHub**, and allow Render to see your `studymind` repo.
2. Click **New → Blueprint**. Pick the `studymind` repo. Render reads `render.yaml` and shows a
   service called **studymind-api**.
3. It asks you for the values marked as secret. Fill them in from your secrets file:

   | Setting | Value |
   |---|---|
   | `DB_URL`, `DB_USER`, `DB_PASSWORD` | from step 2 |
   | `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | from step 3 |
   | `BREVO_API_KEY`, `MAIL_FROM` | from step 4 |
   | `AI_API_KEY` | from step 5 |
   | `FRONTEND_URL` | `http://localhost:5173` for now (you'll change it in step 8) |
   | `CORS_ORIGINS` | `http://localhost:5173` for now |
   | `GOOGLE_CLIENT_ID` | leave empty for now (step 9) |
   | `SENTRY_DSN` | leave empty for now (step 10) |

   `JWT_SECRET` is generated for you.
4. Click **Apply**. The first build takes 5 to 10 minutes. Watch the **Logs** tab. It's ready when you
   see `Started StudyMindApplication`.
5. Copy your backend address from the top of the page, like `https://studymind-api.onrender.com`.
   Open `https://studymind-api.onrender.com/actuator/health` in your browser. It should say
   `{"status":"UP"...}`.

If it fails to start, the log says why. With `APP_ENV=prod` the app refuses to start with unsafe
settings and tells you which one to fix.

---

## Step 7. Deploy the website on Vercel (10 min)

1. Sign up at https://vercel.com with **GitHub**.
2. **Add New → Project** → import `studymind`.
3. Set **Root Directory** to `frontend` (click **Edit** next to it). Vercel detects Vite.
4. Open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `VITE_API_URL` | your Render address from step 6, like `https://studymind-api.onrender.com` (no `/` at the end) |
   | `VITE_OPERATOR_NAME` | your name, like `Shrey Chauhan`, shown on the Privacy and Terms pages |
   | `VITE_CONTACT_EMAIL` | the email students can write to |

5. Click **Deploy**. After about a minute you get an address like `https://studymind-abc.vercel.app`.
   You can rename it under **Settings → Domains**, for example `studymind-svit.vercel.app`.

---

## Step 8. Connect the two (5 min)

The backend only accepts requests from your website, so tell it the address:

1. Render → **studymind-api → Environment**.
2. Set `FRONTEND_URL` = `https://studymind-abc.vercel.app` (your Vercel address).
3. Set `CORS_ORIGINS` = `https://studymind-abc.vercel.app` (add `,http://localhost:5173` if you also
   want to test from your laptop).
4. **Save Changes**. Render restarts the backend.

Now open your Vercel address, create an account, and check that the confirmation email arrives.

---

## Step 9. Add "Continue with Google" (15 min)

1. Go to https://console.cloud.google.com and create a project called `StudyMind`.
2. Open **Google Auth Platform** (search for it at the top). Click **Get started**:
   - App name `StudyMind`, your support email.
   - Audience: **External**.
   - Contact email, accept the policy, **Create**.
3. **Branding**: add your home page `https://studymind-abc.vercel.app`, privacy policy
   `https://studymind-abc.vercel.app/privacy` and terms `https://studymind-abc.vercel.app/terms`.
4. **Audience**: click **Publish app** so anyone can sign in, not only test users. StudyMind only
   asks for name, email and picture, so Google doesn't need to review it.
5. **Clients → Create client**:
   - Application type: **Web application**, name `StudyMind web`.
   - **Authorized JavaScript origins**: add `https://studymind-abc.vercel.app` and `http://localhost:5173`.
   - Redirect URIs: leave empty.
   - **Create**, then copy the **Client ID** (ends in `.apps.googleusercontent.com`).
6. Render → **Environment** → set `GOOGLE_CLIENT_ID` to it → **Save Changes**.

The login page shows the Google button once the backend restarts. No change is needed on Vercel.

---

## Step 10. Turn on error tracking with Sentry (10 min, optional)

1. Sign up at https://sentry.io (free Developer plan).
2. Create a project for **Spring Boot**. Copy its DSN to Render as `SENTRY_DSN`.
3. Create a second project for **React**. Copy its DSN to Vercel as `VITE_SENTRY_DSN`, then
   **Deployments → ⋯ → Redeploy** so the website picks it up.

Sentry then emails you when the app crashes, with the exact line of code.

---

## Step 11. Stop the 1-minute wake-up delay (optional)

Render's free server sleeps after 15 minutes without visitors, and the next visitor waits about a
minute. Two fixes:

- **Free:** create a free monitor at https://uptimerobot.com that opens
  `https://studymind-api.onrender.com/actuator/health` every 10 minutes. The 750 free hours a month
  cover one server running all month.
- **Paid (best for a real launch):** in Render, change the instance type to a paid one (from about
  $7/month). It never sleeps and starts faster.

---

## Step 12. Test before you share the link

Go through this on your phone and laptop:

- [ ] Create an account with email → confirmation email arrives → link works
- [ ] Sign out → **Forgot password?** → reset email → new password works
- [ ] **Continue with Google** works
- [ ] Upload a PDF → it becomes "ready" → chat with it, make flashcards, a quiz and a mind map
- [ ] Settings shows **Today's usage**
- [ ] `/privacy` and `/terms` open without signing in
- [ ] Settings → **Delete account** works (try it on a test account)
- [ ] Render logs show no errors

Then share the link with 20 to 50 classmates and ask them for feedback.

---

## Everyday use

- **Updating the app:** change code, then `git add .`, `git commit -m "what changed"`, `git push`.
  GitHub runs the tests, and Render and Vercel deploy the new version automatically.
- **Seeing problems:** Render → Logs, and Sentry.
- **Changing limits:** Render → Environment → `LIMIT_AI_PER_DAY` (default 40) and
  `LIMIT_UPLOADS_PER_DAY` (default 10).
- **Backups:** Neon keeps a short history you can restore from (Neon → Backup & restore). Once a month,
  also keep your own copy. With Docker Desktop running, in PowerShell:

  ```powershell
  docker run --rm -v ${PWD}:/out postgres:16 pg_dump "postgresql://USER:PASSWORD@HOST/neondb?sslmode=require" -f /out/studymind-backup.sql
  ```

- **Running the demo locally still works exactly as before:** `docker compose up --build`, then
  http://localhost:5173 and **Try the demo account**. Emails are printed in the backend log.

---

## If something goes wrong

| What you see | Fix |
|---|---|
| Website says "Failed to fetch" or the browser console says **CORS** | `CORS_ORIGINS` on Render must exactly match your Vercel address: `https://`, no `/` at the end |
| First load takes a minute | Render's free server was asleep. See step 11 |
| Render log: `APP_ENV=prod needs JWT_SECRET...` | Set `JWT_SECRET` to a long random string (Render → Environment → Generate) |
| Render log: `Connection refused` or `password authentication failed` | Re-check `DB_URL`, `DB_USER`, `DB_PASSWORD` from step 2, and that `DB_URL` starts with `jdbc:postgresql://` |
| Render log: `STORAGE_TYPE=s3 needs...` | One of the `S3_` values is missing (step 3) |
| Upload fails with "Access Denied" | The R2 token needs **Object Read & Write** on the `studymind-notes` bucket |
| No emails | Check spam; check that `MAIL_FROM` uses the sender you verified in Brevo; Brevo → **Transactional → Logs** |
| Google button missing | `GOOGLE_CLIENT_ID` isn't set on Render, or the backend hasn't restarted yet |
| Google popup: "origin not allowed" | Add your exact Vercel address under **Authorized JavaScript origins** (step 9). It can take 5 minutes to apply |
| "You've used all 40 AI actions for today" | That's the daily limit working. Raise `LIMIT_AI_PER_DAY` if you want |
| Render: "Out of memory" | Rare on 512 MB. Upgrade the instance, or set `AI_EMBEDDINGS=false` |

---

## Before a wider launch

- The Privacy and Terms pages are a plain-language starting point, not legal advice. Read them,
  make sure they match what you actually do, and ask your college's faculty adviser if you're unsure.
- Switch Gemini to the paid tier (step 5).
- Consider a custom domain (Vercel → Settings → Domains) and sending emails from it (step 4).
- `DEMO_SEED` is `false` in production, so there's no shared demo account. Keep it that way: everyone
  would be editing the same data.
