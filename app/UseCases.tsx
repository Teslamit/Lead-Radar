// Who gets the most from Lead Radar (see icp.md: freelancers and consultants who sell their own services).
// No numbers or customer results: there are none yet.
const cases = [
  {
    title: "Your pipeline is empty",
    text: "People post, in public, that they need what you do. Lead Radar finds those posts, so you can reach out while the problem is fresh.",
  },
  {
    title: "No audience yet",
    text: "You don't need followers. You write to someone who has just said they have the problem, in their own words, one person at a time.",
  },
  {
    title: "Your first ten clients",
    text: "A short list of real posts, best first, beats posting every day and hoping the right person scrolls past.",
  },
];

export default function UseCases() {
  return (
    <section id="who">
      <h2 className="section-title">Built for people with a service to sell</h2>
      <p className="note">Freelancers and consultants who find clients by hand today.</p>
      <div className="points">
        {cases.map((c) => (
          <div className="point" key={c.title}>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
