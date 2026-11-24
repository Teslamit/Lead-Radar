// Shown under the keywords box in both forms. Short keywords (1 to 3 words) matched many more
// posts than long phrases in our tests, because the post source needs every word to appear.
export default function KeywordHint() {
  return (
    <p className="note keyword-hint">
      <b>Use short keywords</b> of 1 to 3 words that people in your market actually write. They find more posts than long phrases.
      <br />
      Good: <em>invoicing</em>, <em>late payments</em>, <em>freelancer</em>
      <br />
      Less good: <em>tired of chasing invoices for the third week in a row</em>
    </p>
  );
}
