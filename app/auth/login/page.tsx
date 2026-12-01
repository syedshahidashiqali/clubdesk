import AuthForm from "@/components/auth-form";

export const instant = false;

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><i /><i /><i /></span><strong>clubdesk</strong></div>
        <p className="auth-eyebrow">WELCOME BACK</p>
        <h1>Good to have you here.</h1>
        <p className="auth-description">Sign in with the account provided for your club.</p>
        <AuthForm />
        <p className="auth-footnote">For access, ask your club administrator. Each account is assigned to one club.</p>
      </section>
    </main>
  );
}
