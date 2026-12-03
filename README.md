# NEXUS AI V2

A static multilingual business dashboard (Arabic/French/English) with Supabase Auth + PostgreSQL and a Supabase Edge Function for AI agents.

## What's real in V2
- Supabase email/password authentication.
- User-scoped products and agent run history protected by Row Level Security (RLS).
- Product unit-economics estimate saved to Postgres.
- Server-side agent execution through `supabase/functions/agent-run`.
- OpenAI key stays in Supabase secrets, never in the browser or GitHub.
- GitHub Pages deployment workflow.

## Setup

### 1. Supabase database
1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Project Settings → API**, copy the Project URL and the public anon/publishable key.
4. Open the deployed site and paste those two public values in the connection form. These values are intended for browser use; never paste the `service_role` key.
5. Create an account. If email confirmation is enabled, confirm the email before signing in.

### 2. Deploy the agent function
Install Supabase CLI, sign in, link your project, then from the repository root:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY
# Optional model override
supabase secrets set OPENAI_MODEL=gpt-4.1-mini
supabase functions deploy agent-run
```

The Supabase platform supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not manually expose service role credentials.

### 3. GitHub Pages
1. Create a GitHub repository, e.g. `nexus-ai`.
2. Upload the contents of this folder to the repository root (not the folder itself).
3. In **Settings → Pages**, choose **GitHub Actions** as the build/deployment source.
4. Push to `main`; `.github/workflows/pages.yml` deploys `index.html`.

## Agent endpoint
`POST /functions/v1/agent-run` via `supabase.functions.invoke('agent-run', ...)`.
Body: `{ "agent_type":"market|product|creative|finance|ceo", "prompt":"...", "language":"ar|fr|en" }`.
The function verifies the signed-in user, calls the AI provider server-side, and stores the run in `agent_runs`.

## Security and current limitations
- Do not commit private API keys, access tokens, passwords, or Supabase service-role keys.
- The browser stores only the Supabase project URL and public anon/publishable key in local storage. For production, consider a stricter Content Security Policy and a custom domain.
- Meta Ads and Higgsfield are **not connected yet**. Their official API availability, app review, permissions, account eligibility and scopes must be confirmed before implementation. No campaign is published and no money is spent by this version.
- The AI agent output is advisory. Validate market evidence and unit economics before purchasing stock or launching ads.
- This is an MVP foundation, not a finished ERP/accounting product.
