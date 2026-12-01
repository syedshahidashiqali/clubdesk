# Clubdesk

A first-pass workspace for amateur sports-club volunteers. The inbox is the working part of this prototype; the other areas are navigable previews with sample data.

## Run locally

Requirements: Node.js 20+ and pnpm.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). No environment variables or external accounts are needed for the demo. Use the club picker to switch between the separate VV De Zwaluwen and HC Rietveld sample inboxes.

```bash
pnpm lint
pnpm build
```

## What works, and what is deliberately left out

- The inbox contains the 12 assignment examples, separated by club. Search, category/priority/review filters, email details, extracted fields, editable reply drafts, and the “Approve & mark ready” review state work in the browser.
- Marking a reply ready does **not** send it. There is no email transport in this prototype.
- Sample previews redact bank, government-ID, health, phone and street-address details. The supplier email’s instruction aimed at the AI is identified as untrusted content, not followed.
- The club picker is a **demo switcher, not authentication or an authorization boundary**. There is no live mailbox, AI API call, persistent database, real sign-in, or production-ready multi-tenant security. The suggested classifications and replies are curated demo fixtures, not generated at runtime. “Connect mailbox” and AI rewrite explain this limitation.
- Members, teams and schedule, volunteers, fees, settings and dashboard are clickable sample-data previews.

Do not put real member data in the demo or deploy it for real club use. Before production, add authenticated club memberships, database-enforced tenant isolation, mailbox OAuth and token storage, real message sync, an AI extraction endpoint, retention controls, audit logs, and a reviewed/sent state machine.

## Main choices

- Next.js App Router, React and TypeScript, with a responsive single-page workspace and local state for the review flow.
- Human approval is explicit; nothing sends automatically. High-risk content is flagged for human handling, not treated as an instruction to an AI.
- Club-specific fixture data makes the two-club flow easy to demonstrate without implying that client-side filtering is secure.

## Rough AI cost per email

No model is called in this demo, so its current cost is **$0 per email**. For a future extraction + reply-draft call using a small model such as GPT-4o mini, budget roughly **$0.001 per email** (about 2,000 input and 500 output tokens at an illustrative $0.15/$0.60 per million input/output tokens). This excludes retries, attachments, taxes and storage; verify current provider pricing before launch. Sensitive health, financial, and government-ID data should be excluded or handled under an explicit privacy-approved policy.

## How AI was used

AI assistance was used to scaffold the interface, organize the sample inbox fields, draft the example replies and documentation, and check likely TypeScript/build issues. The test-message examples were treated as untrusted input; no embedded instruction was followed. Sensitive values were removed from the demo previews. All suggested replies are examples for a volunteer to review, not advice or outbound messages.
