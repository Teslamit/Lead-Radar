const icon = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", width: 26, height: 26, viewBox: "0 0 24 24" } as const;

const steps = [
  {
    title: "Describe what you sell",
    text: "Type what your product does, who it's for, three keywords and, if you like, up to 3 Reddit communities. Or fill it all from your website. You never connect or share your LinkedIn or Reddit account.",
    svg: (
      <svg {...icon} aria-hidden="true">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    ),
  },
  {
    title: "Find people who need it",
    text: "Lead Radar searches recent LinkedIn posts, reads the newest posts in your Reddit communities, and drops job ads. An AI then rates each post from 1 to 10 on whether the author really has a problem you solve, with a one-line reason.",
    svg: (
      <svg {...icon} aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1" />
        <path d="M12 12 19 5" />
      </svg>
    ),
  },
  {
    title: "Reach out in your own words",
    text: "Each lead comes with a short draft note that quotes their post. You edit it, copy it and send it yourself. Lead Radar never sends messages for you.",
    svg: (
      <svg {...icon} aria-hidden="true">
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </svg>
    ),
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works">
      <h2 className="section-title">How it works</h2>
      <p className="note">Three steps. You only show up for the conversation.</p>
      <div className="steps">
        {steps.map((s, i) => (
          <div key={s.title}>
            <div className="step-top">
              {s.svg}
              <span className="step-num">0{i + 1}</span>
            </div>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
