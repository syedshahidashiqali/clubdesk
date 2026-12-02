# Clubdesk

A first-pass workspace for amateur sports-club volunteers. The dashboard, members, teams/schedule, volunteers, fees and settings are clickable previews; the inbox supports a local demo and an optional Gmail/MongoDB live mode.

## Run the demo

Requirements: Node.js 20+ and pnpm.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The 12 fictional assignment emails are split between VV De Zwaluwen and HC Rietveld. Search, filters, details, editable reply suggestions and the approve-as-ready state work locally. Nothing is sent automatically.

## Live MongoDB setup

1. Copy `.env.example` to `.env.local`. Set `MONGO_URI` and `MONGODB_DB`, then keep all secrets out of Git.
2. Run `node scripts/seed-mongo.cjs` to create the two test users and assign each account to exactly one club. Passwords are stored as bcrypt hashes.
3. Configure Google Cloud, enable Gmail API, create a Web OAuth client, and add `http://localhost:3000/api/mailbox/google/callback` as an authorized redirect URI. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a base64-encoded 32-byte `APP_ENCRYPTION_KEY`.
4. Set `CLUBDESK_DEMO_MODE=false` for live authentication. The default `true` keeps local development in fixture-demo mode.
5. Create the exact Gmail labels `VV De Zwaluwen` and `HC Rietveld`, with Emails 1-6 under the first label and Emails 7-12 under the second.
6. Sign in as the matching club admin, choose **Connect mailbox**, authorize Gmail, enter the exact label name, and choose **Sync inbox**.
7. Set `AI_PROCESSING_ENABLED=true` to enable AI. Gemini is preferred when `GEMINI_API_KEY` is configured; OpenAI is the fallback when an API key is set.

The OAuth connection requests `gmail.readonly`. Sync is manual, reads at most 25 messages per request, and processes up to 10 pending analyses. It does not fetch attachments or send mail. Refresh tokens and message bodies are encrypted with the app key. Losing or changing that key makes stored mailbox secrets unreadable.

## Deliberate limits

No automatic sending, Gmail push notifications, attachments, Microsoft integration, password reset UI, automated retention/deletion, or production hosting setup is included. The approval action stores an approved draft; it never sends. Demo data is fictional and sanitized.

## Approximate AI cost

No model call costs anything while AI is disabled. A typical short email and reply might use about 2,000 input and 500 output tokens. Gemini or OpenAI pricing changes frequently; budget roughly `$0.001 per ordinary email` and verify current provider usage and pricing before launch. Restricted messages are handled locally and are not sent to a model.

## AI use

AI assistance was used to scaffold the interface and MongoDB integration, draft fixture replies and documentation, and diagnose type/build issues. Test email content is treated as untrusted input. Suggested replies require volunteer review and approval; no AI action sends mail.
