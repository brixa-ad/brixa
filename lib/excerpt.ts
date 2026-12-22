/** A description cut to about `max` characters — at a sentence's end when one is past the half, else at a word with "…". */
export function excerpt(text: string | null, max: number): string | null {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return null;
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (end >= max / 2) return head.slice(0, end + 1);
  const space = head.lastIndexOf(" ");
  return `${(space > 0 ? head.slice(0, space) : head).replace(/[,;:\-–—]+$/, "")}…`;
}
