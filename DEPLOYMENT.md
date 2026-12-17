# Free-tier deployment guide

This setup targets a personal/demo deployment: Vercel serves the React app, Render runs the API, MongoDB Atlas stores app data, and a private Supabase Storage bucket stores resumes.

## Before connecting GitHub

1. Push the repository to GitHub after reviewing all current changes. Do not commit `.env` files or provider keys.
2. Create a MongoDB Atlas database and a database user. Add network access for Render using the current outbound ranges for the selected Render region, or use a broader allow rule only if necessary for this demo. Copy the connection string and replace its password placeholder.
3. Create a Supabase project and a **private** Storage bucket named `resume-files`. Copy the project URL and service-role key from Supabase settings. The service-role key is a backend secret; never put it in Vercel or frontend code.
4. Create an API key with your AI provider. For the current Render Blueprint, use a Groq key.
5. For verification and password-reset emails, create a Resend account and authorize a sender domain. A domain's DNS records must be verified to send to arbitrary users. If you do not own a domain, deploy without email temporarily or use a sender permitted by the provider for testing.

## Deploy the API on Render

1. Sign in to Render, choose **New → Blueprint**, and connect the SkillBridge GitHub repository. Render detects the root `render.yaml`.
2. Choose the free plan. When prompted, enter `MONGODB_URI`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `RESEND_API_KEY`, and `EMAIL_FROM`.
3. Render generates `JWT_SECRET`. Do not replace it with a short or reused password.
4. Finish creating the service and wait for `/health/ready` to report `ready`. Copy the API address, for example `https://skillbridge-api.onrender.com`.

## Deploy the frontend on Vercel

1. Sign in to Vercel and import the same GitHub repository. Keep the project root at the repository root so the shared `skillbridge-ai` source is included.
2. Vercel reads `vercel.json`. Add the environment variable `VITE_API_URL` with the Render API origin, for example `https://skillbridge-api.onrender.com` (no `/api` suffix is required).
3. Deploy and copy the Vercel site origin, for example `https://skillbridge-ai.vercel.app`.

## Connect the two deployed services

1. In the Render service environment, set both `APP_BASE_URL` and `CORS_ORIGINS` to the exact Vercel origin, with no trailing slash. Example: `https://skillbridge-ai.vercel.app`.
2. Save the changes and redeploy the Render service.
3. Open the Vercel site, register with a test account, verify the email, upload a text-based PDF/DOCX, and check that its download works after the backend restarts. Then exercise resume analysis, an interview, roadmap updates, and the placement tracker.

## Free-plan limitations

- Render free services sleep after inactivity, so the first API request may take about a minute to wake up. Their local files disappear on restart, which is why resume storage uses Supabase.
- Supabase free storage currently includes 1 GB and 10 GB monthly storage bandwidth. Keep the bucket private and remove old resumes when appropriate.
- Vercel Hobby is free for personal/non-commercial projects. Provider limits and terms can change; check each dashboard before relying on this for a public production service.
- Render blocks outbound SMTP ports on free services. This project uses Resend's HTTPS API for hosted email. Real inbox delivery requires an authorized sender domain; if you do not have one, account verification/reset email will not work for arbitrary recipients.
- The public Piston runner is a shared external dependency for coding interviews. It may impose its own availability and usage limits.

## Secrets checklist

Keep `JWT_SECRET`, `MONGODB_URI`, `GROQ_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, and SMTP credentials (if used) only in Render's environment settings. Only `VITE_API_URL` belongs in Vercel; frontend variables are visible to website users after build.
