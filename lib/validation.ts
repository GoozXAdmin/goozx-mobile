/**
 * A person's name: letters (English, accented Latin or Ge'ez/Amharic script), spaces,
 * apostrophes, periods and hyphens, with at least two letters. Rejects digits and symbols.
 */
const NAME_CHARS = /^[A-Za-zÀ-ÖØ-öø-ÿሀ-፿\s'.-]+$/;
const LETTER = /[A-Za-zÀ-ÖØ-öø-ÿሀ-፿]/g;

export function isPersonName(value: string) {
  const name = value.trim();
  return NAME_CHARS.test(name) && (name.match(LETTER)?.length ?? 0) >= 2;
}
