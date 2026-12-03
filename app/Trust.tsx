// What Lead Radar will and won't do, in plain words. Every line here is true of the product today:
// it only drafts, it never touches the user's accounts, and a note says what the user does.
const points = [
  {
    title: "It never sends for you",
    text: "No auto-messages, no auto-comments, no connection requests. Lead Radar finds the post and drafts a note. You read it, change it and send it yourself.",
  },
  {
    title: "Your account, not ours",
    text: "You never log in to Lead Radar with your LinkedIn or Reddit details. Anything you send comes from your own profile, with your own history, so people can see who is writing.",
  },
  {
    title: "Honest about who's writing",
    text: "A note quotes the person's own post and says what you do. It never pretends to be a customer or a stranger, and it never claims facts that aren't in their post.",
  },
];

export default function Trust() {
  return (
    <section id="trust">
      <h2 className="section-title">Your voice. Your account. You press send.</h2>
      <p className="note">Some tools in this space send messages for you. Lead Radar finds the post and writes the first draft, then stops.</p>
      <div className="points">
        {points.map((p) => (
          <div className="point" key={p.title}>
            <h3>{p.title}</h3>
            <p>{p.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
