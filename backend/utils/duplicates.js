/**
 * Duplicate-item alert (custom feature).
 * Compares a new report against existing reports of the same type and
 * category, using a simple token-overlap similarity score, so a student
 * sees "3 similar items already reported" before posting again.
 */

const STOP_WORDS = new Set([
  "the", "a", "an", "my", "of", "in", "on", "at", "with", "and", "for",
  "is", "was", "lost", "found", "item", "black", "new",
]);

const tokens = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

const similarity = (a, b) => {
  const first = new Set(tokens(a));
  const second = new Set(tokens(b));

  if (first.size === 0 || second.size === 0) return 0;

  let shared = 0;
  first.forEach((word) => {
    if (second.has(word)) shared += 1;
  });

  return shared / Math.min(first.size, second.size);
};

/**
 * @returns {Promise<Array<{id,title,location,reportedOn,score}>>}
 */
const findPossibleDuplicates = async (Item, { title, category, status }) => {
  const candidates = await Item.find({ category, status });

  return candidates
    .map((item) => ({
      id: String(item._id),
      title: item.title,
      location: item.location,
      reportedOn: item.reportedOn,
      score: Number(similarity(title, item.title).toFixed(2)),
    }))
    .filter((item) => item.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
};

module.exports = { findPossibleDuplicates, similarity };
