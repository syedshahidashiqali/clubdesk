import AuthForm from "@/components/auth-form";

export const instant = false;

export default function NoClubPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><i /><i /><i /></span><strong>clubdesk</strong></div>
        <p className="auth-eyebrow">ACCOUNT SETUP</p>
        <h1>No club access yet.</h1>
        <p className="auth-description">Your sign-in is valid, but an administrator still needs to assign your account to a club.</p>
        <AuthForm />
        <p className="auth-footnote">Ask your club administrator to assign your account to the correct club.</p>
      </section>
    </main>
  );
}
