import AuthPage from "../AuthPage";

export const metadata = { title: "Create your account", alternates: { canonical: "/signup" } };

export default function SignupPage() {
  return <AuthPage mode="signup" />;
}
