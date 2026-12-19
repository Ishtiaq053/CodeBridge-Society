/**
 * Counts visible words without changing the user's original whitespace.
 * A word is a contiguous non-whitespace sequence, matching the server rule.
 */
export function countWords(value) {
  return String(value).match(/\S+/gu)?.length ?? 0;
}

/**
 * Returns the original text when it is within the limit. When it exceeds the
 * limit, it removes text beginning with the first disallowed word, retaining
 * all preceding line breaks, indentation, and paragraph spacing verbatim.
 */
export function limitWords(value, maximum) {
  const text = String(value);
  const words = [...text.matchAll(/\S+/gu)];
  if (words.length <= maximum) return text;
  return text.slice(0, words[maximum].index);
}
