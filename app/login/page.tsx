import AuthPage from "../AuthPage";

export const metadata = { title: "Sign in", alternates: { canonical: "/login" } };

export default function LoginPage() {
  return <AuthPage mode="login" />;
}
