# Clubdesk

A first-pass workspace for amateur sports-club volunteers. The dashboard, members, teams/schedule, volunteers, fees and settings are clickable previews; the inbox supports a local demo and an optional Gmail/Supabase live mode.

## Run the demo

Requirements: Node.js 20+ and pnpm.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The 12 fictional assignment emails are split between VV De Zwaluwen and HC Rietveld. Search, filters, details, editable reply suggestions and the approve-as-ready state work locally. Approval never sends a message. The development build uses demo mode by default.

## Optional live setup

1. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key. Keep all secrets out of Git.
2. Apply [`supabase/migrations/20261201000000_clubdesk.sql`](./supabase/migrations/20261201000000_clubdesk.sql) in the Supabase SQL Editor.
   For the supplied fictional test accounts, also apply [`supabase/migrations/20261202000000_test_account_bootstrap.sql`](./supabase/migrations/20261202000000_test_account_bootstrap.sql). It confirms those test emails and assigns exactly one admin club. Replace or remove this bootstrap migration for a real production project.
3. Create two users in Supabase Auth. Add one admin membership per user by running this once for each account, substituting its email and club slug:

   ```sql
   insert into public.memberships (user_id, club_id, role)
   select u.id, c.id, 'admin'
   from auth.users u
   join public.clubs c on c.slug = 'zwaluwen'
   where u.email = 'zwaluwen-admin@example.test'
   on conflict (user_id, club_id) do update set role = excluded.role;
   ```

   Use `rietveld` for the second club. Give each user its own unique password outside the repository.
4. Configure the Google Cloud project, enable Gmail API, create a Web OAuth client, and add the exact `GOOGLE_REDIRECT_URI` as an authorized redirect URI. Provide `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a fresh 32-byte base64 `APP_ENCRYPTION_KEY` in the deployment environment. Google may require OAuth verification before non-test users can grant the restricted Gmail read-only scope.
5. To test live authentication locally, set `CLUBDESK_DEMO_MODE=false`; the default `true` keeps local development in the fixture demo. In production, set the Supabase variables and secrets and explicitly set `CLUBDESK_DEMO_MODE=false`. The admin signs in, chooses **Connect mailbox**, authorizes the mailbox, and enters the exact Gmail label name. Create the label in Gmail first, and add the 12 test messages under their club's label.
6. To enable triage, set `AI_PROCESSING_ENABLED=true` and provide `OPENAI_API_KEY`; `OPENAI_MODEL` defaults to `gpt-4o-mini`. AI is off by default. Lint and build with `pnpm lint` and `pnpm build`.
   A configured `GEMINI_API_KEY` is used before OpenAI; set `GEMINI_MODEL` to override it.

The OAuth connection requests `gmail.readonly`. Sync is manual, reads at most 25 messages per request, and processes up to 10 pending analyses; it does not fetch attachments or send mail. Refresh tokens and message bodies are encrypted by the app key. Losing/changing that key without re-encrypting stored data makes those records unreadable. Health, safeguarding, conduct, complaint, financial-hardship, and address-related emails are handled with conservative local triage and are restricted to club admins; they are not sent to OpenAI. Other messages are sent to OpenAI after regex redaction of common identifiers, but names and club details may remain. Obtain client approval and confirm provider/privacy terms before processing real member data. Keyword detection is a safeguard, not a substitute for human review or a privacy assessment.

## Deliberate limits

No automatic sending, Gmail push notifications, attachments, Microsoft integration, password reset/signup UI, automated retention/deletion, or production hosting setup is included. The approval action only stores an editable draft as approved; it never sends. Demo data is fictional and sanitized. Do not enter real member data in demo mode.

## Approximate AI cost

No model call costs anything while AI is disabled. A typical short email and reply might use about 2,000 input and 500 output tokens; at an illustrative GPT-4o mini rate of $0.15/$0.60 per million input/output tokens, that is about **$0.0006 per email** before prompt/schema overhead, retries, or taxes. Budget around **$0.001 per ordinary email** and check OpenAI's current pricing and actual usage before launch. Restricted messages are handled locally and incur no model cost.

## AI use

AI assistance was used to scaffold the interface and integrations, draft the fixture replies and documentation, and help diagnose type/build issues. Test email content was treated as untrusted input. Suggested replies require volunteer review and approval; no AI action sends mail.
