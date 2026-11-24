import type { Metadata } from "next";
import LegalPage from "../LegalPage";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to contact Lead Radar, including how to ask for your account to be deleted.",
  alternates: { canonical: "/contact" },
};

export default function Contact() {
  const email = process.env.CONTACT_EMAIL;
  return (
    <LegalPage title="Contact">
      {email ? (
        <>
          <p>
            Questions, feedback, or a request to delete your account? Email us at <a href={`mailto:${email}`}>{email}</a>.
          </p>
          <p className="note">To delete your account, write from the email address you signed up with.</p>
        </>
      ) : (
        <p>Contact details are coming soon.</p>
      )}
    </LegalPage>
  );
}
