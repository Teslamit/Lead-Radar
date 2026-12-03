import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { isPaid } from "@/lib/plans";
import { countSaved, summary } from "@/lib/savedLeadsStore";
import { sampleUsageFor, usageFor } from "@/lib/usage";
import AccountBox from "../AccountBox";
import Footer from "../Footer";
import LockedFeatures from "../LockedFeatures";
import Nav from "../Nav";
import Pricing from "../Pricing";
import SavedLeads from "../SavedLeads";
import SearchForm from "../SearchForm";
import TrySample from "../TrySample";

export const metadata = { title: "Dashboard", robots: { index: false } };

// The signed-in part of Lead Radar. Paid plans get everything: search, saved leads with follow-up
// reminders, and plans. The Free plan gets the example leads and its monthly free samples, with the
// paid features shown locked. What the page needs is read here, on the server, so it arrives complete.
export default async function Dashboard() {
  const user = await getUser();
  if (!user) redirect("/login");
  const paid = isPaid(user.plan);
  // When the paid plan ends, written out here on the server (one fixed format, India time).
  const paidUntil =
    paid && user.plan_until
      ? new Date(user.plan_until).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
      : "";

  if (!paid) {
    const [samples, kept] = await Promise.all([sampleUsageFor(user), countSaved(user.id)]);
    return (
      <>
        <Nav email={user.email} />
        <main id="main" className="dashboard">
          <header className="dash-head">
            <p className="eyebrow">Free plan</p>
            <h1>
              See what Lead Radar can <span className="grad">find you</span>
            </h1>
            <nav className="dash-tabs" aria-label="Dashboard sections">
              <a href="#try">Examples and samples</a>
              <a href="#unlock">Paid features</a>
              <a href="#pricing">Plans</a>
            </nav>
          </header>
          <TrySample samplesLeft={samples.left} samplesPerMonth={samples.plan.sampleTries} />
          <LockedFeatures keptSaved={kept} />
          <Pricing signedIn currentPlan={user.plan} />
          <AccountBox email={user.email} paid={false} reminderEmails={!!user.reminder_emails} />
        </main>
        <Footer />
      </>
    );
  }

  const [{ plan, left }, saved] = await Promise.all([usageFor(user), summary(user.id)]);
  return (
    <>
      <Nav email={user.email} />
      <main id="main" className="dashboard">
        <header className="dash-head">
          <p className="eyebrow">{plan.name} plan</p>
          <h1>
            Let's find your next <span className="grad">client</span>
          </h1>
          <nav className="dash-tabs" aria-label="Dashboard sections">
            <a href="#search">Find leads</a>
            <a href="#saved">Saved leads{saved.leads.length ? ` (${saved.leads.length})` : ""}</a>
            <a href="#pricing">Plans</a>
          </nav>
        </header>
        <div className="panel" id="search">
          <SearchForm
            initialMe={{
              email: user.email,
              plan: plan.name,
              planId: plan.id,
              left,
              limit: plan.limit,
              needsVerification: !user.email_verified,
            }}
          />
        </div>
        <SavedLeads initial={saved} />
        <Pricing signedIn currentPlan={plan.id} paidUntil={paidUntil} />
        <AccountBox email={user.email} paid reminderEmails={!!user.reminder_emails} planName={plan.name} paidUntil={paidUntil} />
      </main>
      <Footer />
    </>
  );
}
