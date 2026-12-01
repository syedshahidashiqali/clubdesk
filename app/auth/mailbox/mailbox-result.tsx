import Link from "next/link";

export default function MailboxResult({ connected }: { connected: boolean }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><i /><i /><i /></span><strong>clubdesk</strong></div>
        <p className="auth-eyebrow">GMAIL CONNECTION</p>
        <h1>{connected ? "Mailbox connected." : "Mailbox not connected."}</h1>
        <p className="auth-description">
          {connected
            ? "Your read-only Gmail label is linked. Return to your inbox and sync it to import messages."
            : "The Gmail connection did not complete. Check the OAuth setup, then try again."}
        </p>
        <Link className="button button-primary auth-submit auth-link" href="/">Return to workspace</Link>
        <p className="auth-footnote">Clubdesk only reads the selected label. It cannot send messages from this connection.</p>
      </section>
    </main>
  );
}
