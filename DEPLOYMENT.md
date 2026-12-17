# Deploy SkillBridge on Netlify

This repository deploys the React frontend and Express API from one Netlify site. Netlify serves the frontend from its CDN, runs the existing Express app with Netlify Server, and runs roadmap reminders as a scheduled function. MongoDB, private resume storage, AI, and email still use their respective service providers.

## 1. Prepare the external services

Before connecting the repository, have these ready:

- A MongoDB Atlas database and database user. Copy the connection string; replace the password placeholder and URL-encode special characters in the password.
- A private Supabase Storage bucket named `resume-files`. Copy the project URL and service-role key. Keep the service-role key in Netlify's runtime environment variables only.
- A Groq API key (or configure Gemini instead).
- A Resend API key and an `EMAIL_FROM` sender address authorized by Resend. Verification and password-reset emails need a sender that Resend permits.
- The administrator email and a unique password at least 12 characters long.

## 2. Import the GitHub repository into Netlify

1. Push the deployment changes to the GitHub `main` branch.
2. In Netlify, choose **Add new project → Import an existing project**, connect GitHub, and select `skillbridge-ai`.
3. Keep the repository root as the base directory. The root `package.json` and lockfile install the API and frontend dependencies where Netlify Server can package them. Netlify reads `netlify.toml`, builds the frontend, publishes `skillbridge-frontend/dist`, and detects the Express Server and scheduled function.
4. Select the **Free** plan. Netlify Server is currently in Early Access and consumes usage credits; the Free plan has a monthly hard limit, after which projects pause until the next cycle. Review eligibility and current usage in your Netlify account before relying on it.

The first deployment gives the site its `https://<site-name>.netlify.app` address. Copy that exact origin (without a trailing slash).

## 3. Add runtime environment variables

In **Project configuration → Environment variables**, add these for the **Functions** scope (Netlify Server reads the same runtime environment):

```text
NODE_ENV=production
JWT_SECRET=<random secret with at least 32 characters>
MONGODB_URI=<Atlas connection string>
CORS_ORIGINS=https://<site-name>.netlify.app
APP_BASE_URL=https://<site-name>.netlify.app
ADMIN_NAME=SkillBridge Administrator
ADMIN_EMAIL=<administrator inbox>
ADMIN_PASSWORD=<unique password, at least 12 characters>
AI_PROVIDER=groq
GROQ_API_KEY=<Groq key>
GROQ_MODEL=openai/gpt-oss-120b
SUPABASE_URL=<Supabase project URL>
SUPABASE_SERVICE_ROLE_KEY=<Supabase service-role key>
SUPABASE_RESUME_BUCKET=resume-files
RESEND_API_KEY=<Resend key>
EMAIL_FROM=<authorized sender address>
PISTON_API_URL=https://emkc.org/api/v2/piston
ROADMAP_REMINDER_TIMEZONE=Asia/Kolkata
```

If using Gemini, set `AI_PROVIDER=gemini` and `GEMINI_API_KEY`, and remove the Groq-only variables. Never add secret keys to `netlify.toml`, Vite variables, or frontend source. After saving the variables, trigger a new deploy.

## 4. Verify the deployment

1. Open `https://<site-name>.netlify.app/health/ready`; it should report `ready` and `database: connected`.
2. Register a test account, confirm the verification email, and sign in after administrator approval.
3. Upload a text-based PDF or DOCX and confirm it can still be downloaded after a new deploy. Scanned-document OCR is not supported.
4. Exercise resume review, a mock interview, roadmap updates, and the application tracker. Check Netlify Server and Function logs if a request fails.
5. In MongoDB Atlas, allow the Netlify Server's outbound connections. Netlify Free does not promise a fixed egress address, so use the narrowest network rule available to your account and use a dedicated least-privilege database user.

## Netlify Free-plan notes

- Netlify Server is in Early Access, requires Node.js 24+, and scales to zero after a few idle minutes. The first request can need a cold start. Free/Personal plans run one server instance at a time.
- The Free plan has 300 monthly credits with a hard limit. Server time and builds consume credits; projects pause when the limit is reached. Review the Netlify billing dashboard.
- Scheduled Functions use UTC. The roadmap reminder runs Mondays at 03:30 UTC, which is 09:00 in Asia/Kolkata.
- Uploaded resumes are written temporarily under `/tmp` and persisted in the private Supabase bucket; Netlify's temporary disk is not durable.
- The public Piston code runner is a shared external dependency and may impose availability or usage limits.
