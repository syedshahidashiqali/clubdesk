# Clubdesk — design note

## Product and architecture

One club workspace contains an overview, shared inbox, members, teams and schedule, volunteers, fees, and settings. The inbox is the MVP: an admin connects a club-owned Gmail label; a manual sync imports messages; triage extracts a category, urgency, summary, details, and reply suggestion; a volunteer edits and approves a stored draft. There is deliberately no sending endpoint. Next.js serves the UI and authenticated API routes, Supabase Auth/Postgres provides identity and tenant-scoped persistence, Gmail provides read-only mailbox access, and OpenAI is an optional server-side triage provider.

## Data model

`clubs` → `memberships(user_id, club_id, role)` is the tenant boundary. Each club has at most one `mailboxes` row containing the Gmail label and encrypted refresh token. `email_messages` stores the provider ID, sender, subject, received time, encrypted body, analysis, and restricted flag; `email_drafts` stores the editable response and approval state; `audit_events` records key actions. Row-level security checks membership and limits restricted-message visibility to admins. In a fuller product, add members, teams, sessions, fees, retention metadata, richer audit history, and model/version/confidence fields.

## Integrations, risks and privacy

Use Gmail OAuth with the read-only scope, never shared passwords. Handle token revocation, OAuth verification, quotas, duplicate/out-of-order messages, partial failures, retries, and unavailable providers; sync is idempotent by provider message ID but currently manual and capped. AI may hallucinate or be prompt-injected: validate structured output, treat message text as untrusted, minimize/redact inputs, and require human review. Sensitive health, safeguarding, conduct, complaint, finance, and address content is conservatively handled locally and admin-only; keyword detection can miss cases, so it is not a legal or safety guarantee. Encrypt tokens and bodies at rest, keep keys in deployment secrets, enforce per-request membership checks plus RLS, use least privilege, and define retention/deletion and incident procedures before real data. Audit inserts are best effort in this prototype, not a tamper-proof compliance record.

## Four-week plan and client questions

1. Confirm workflows, roles, privacy/legal basis, providers, retention and acceptance criteria; prototype with volunteers.
2. Harden authentication, RLS and provisioning; complete mailbox OAuth/sync, retries and observability.
3. Evaluate triage quality/cost on approved data; add review workflows, accessibility, and security tests.
4. Pilot with one club, resolve edge cases, train volunteers, document support and roll out gradually.

Before starting: Which mail providers and label setup are used? Who may read safeguarding, health, board, and payment messages? Who may approve or eventually send replies? Which member/fee systems must integrate? What are the lawful basis, retention and deletion rules? What languages, volumes, response targets and accessibility requirements matter? Who signs off on model quality and low-confidence handling?
