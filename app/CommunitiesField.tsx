// The optional fourth box in both lead forms: Reddit communities whose newest posts are read
// alongside the LinkedIn search. Empty = LinkedIn only. The server keeps at most 3 valid names.
export default function CommunitiesField({ defaultValue, placeholder = "e.g. freelance, smallbusiness" }: { defaultValue?: string; placeholder?: string }) {
  return (
    <label>
      <span className="field-num">4</span> Reddit communities <span className="note">(optional, up to 3, separated by commas)</span>
      <input name="communities" defaultValue={defaultValue} placeholder={placeholder} autoComplete="off" spellCheck={false} />
      <span className="note field-help">
        We read the newest posts in these subreddits as well as LinkedIn. Pick ones where your buyers ask for help. Leave it empty for
        LinkedIn only.
      </span>
    </label>
  );
}
