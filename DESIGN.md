# Clubdesk — implementation note

## Product and architecture

One club workspace contains an overview, shared inbox, members, teams/schedule, volunteers, fees and settings. The inbox is the MVP: sync club-owned mailboxes, normalize messages, classify and extract a small set of fields, draft a reply, then let an authorized volunteer edit and approve it. Approval creates a reviewable “ready” state; a separate, explicit send action should be required. Next.js serves the UI and authenticated server endpoints; PostgreSQL/Supabase stores tenant-scoped data; a background worker handles mailbox sync and AI work.

## Data model

`clubs` → `memberships(user_id, club_id, role)` is the tenant boundary. A club has `mailboxes` (provider, encrypted OAuth reference, label, sync cursor), `teams`, `members`, `events`, `fees` and `volunteer_shifts`. Each `emails` row has `club_id`, mailbox/provider ID, sender, subject, body reference, received time, status and category. `email_extractions` and `reply_drafts` reference the email and carry model/version, confidence, reviewer, timestamps and approval state. `audit_events` records access, edits and send actions. Keep sensitive health/financial details out of AI prompts unless the club has a documented lawful basis and approved handling policy.

## Integrations, risks and safeguards

Use Gmail API or Microsoft Graph OAuth per club mailbox, not shared passwords. Handle token expiry/revocation, provider quotas, duplicate/out-of-order webhooks, attachment limits, partial sync and retries idempotently; keep a last-successful sync cursor and surface failures. The model can hallucinate, misclassify, leak sensitive text or be prompt-injected by an email: constrain output to a schema, treat message text as untrusted data, minimize/redact inputs, set confidence thresholds, log model/version, and require human review. Never send from an AI workflow.

Require verified login and derive club access from server-validated membership on every request. Enforce row-level security using `club_id`; never trust a client-selected club ID. Encrypt OAuth tokens, use least-privilege scopes, TLS, secret management, audit logs, backups, rate limits and data-retention/deletion controls. Apply role-based access and explicit restrictions for health, safeguarding, complaints and payment data. Test cross-club access denial at the database and API layers.

## Four-to-five-week plan

1. Confirm workflows, roles, privacy/legal basis and mailbox providers; prototype inbox; agree data retention and success criteria.
2. Implement authentication, tenant model, RLS, club setup and mailbox OAuth/sync.
3. Add inbox triage, structured extraction, draft generation, review/edit/approve/send controls and audit trail.
4. Build members, teams, schedule, volunteers and fees; add observability, retries, security and accessibility testing.
5. Pilot with one club, review model quality and costs, fix edge cases, train volunteers and roll out gradually.

## Questions before starting

Which mail providers and club mailbox/label setup are in use? Who can see sensitive, safeguarding and board messages, and who may send replies? Are there existing member/team/fee systems to integrate? What are the lawful basis, retention and deletion rules for health and financial information? Which languages, accessibility needs, expected email volumes, uptime and response-time targets matter? Who signs off AI quality and what should happen when confidence is low?
