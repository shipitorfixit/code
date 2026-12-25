const clean = (word) => word.toLowerCase().replace(/[^a-z0-9+#]/g, "");
const separators = /([\s,/()&]+)/;

// Mark the same words that the server matched: whole words, or the start of a word
export function HighlightText({ text, query, match }) {
  const terms = (query || "").split(separators).map(clean).filter(Boolean);
  if (terms.length === 0) return <>{text}</>;

  terms.push(terms.join(""));
  const isMatch = (part) => {
    const word = clean(part);
    if (!word) return false;
    return terms.some((term) =>
      match === "similar" ? word.startsWith(term) : word === term
    );
  };

  return (
    <span>
      {String(text)
        .split(separators)
        .map((part, index) =>
          isMatch(part) ? (
            <mark key={index} className="highlight">
              {part}
            </mark>
          ) : (
            <span key={index}>{part}</span>
          )
        )}
    </span>
  );
}
