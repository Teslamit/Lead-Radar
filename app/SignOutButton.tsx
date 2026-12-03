"use client";

export default function SignOutButton() {
  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }
  return (
    <button type="button" className="secondary small" onClick={signOut}>
      Sign out
    </button>
  );
}
