import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { signupsClosed } from "@/lib/launch";
import AuthPanel from "./AuthPanel";
import { Logo } from "./Nav";

// Shared frame for /login and /signup: a centered card on the brand background.
// Someone already signed in goes straight to the dashboard.
export default async function AuthPage({ mode }: { mode: "login" | "signup" }) {
  if (await getUser()) redirect("/dashboard");
  return (
    <div className="auth-page">
      <div className="auth-bg" aria-hidden="true" />
      <header className="auth-top">
        <Logo />
      </header>
      <main id="main" className="auth-card">
        <AuthPanel initialMode={mode} signupsClosed={signupsClosed()} />
      </main>
      <p className="auth-foot">
        <a href="/">← Back to home</a>
      </p>
    </div>
  );
}
