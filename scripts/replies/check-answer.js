// Checks one answer from the assistant. Code decides; no model judges another.
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = `(${MONTHS.join("|")})[a-z]*\\.?`;
const DATES = [
  [/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, ([, year, month, day]) => [[year, month, day]]],
  // 03/04/2026 can be read two ways, so either may match.
  [/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g, ([, a, b, year]) => [[year, a, b], [year, b, a]]],
  [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}(?:,? (\\d{4}))?(?!\\w)`, "g"), ([, day, month, year]) => [[year, MONTHS.indexOf(month) + 1, day]]],
  [new RegExp(`\\b${MONTH} (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{4}))?(?!\\w)`, "g"), ([, month, day, year]) => [[year, MONTHS.indexOf(month) + 1, day]]],
];
// Words that may claim the debt is closed or proved. A person reads each one.
const RISKY = /\b(closed?|settled|resolved|proof|prove[sdn]?|paid off|no longer owe|not? (longer )?need)/g;

// Models use typographic hyphens, spaces and quotes, which change nothing for a reader.
export function plain(text) {
  return text.normalize("NFKC")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function datesIn(text) {
  return DATES.flatMap(([pattern, read]) => [...text.matchAll(pattern)].map((match) => ({
    text: match[0].trim(),
    readings: read(match).map(([year, month, day]) => ({ year: year && Number(year), month: Number(month), day: Number(day) })),
  })));
}

const sameDate = (a, b) => a.month === b.month && a.day === b.day && (!a.year || !b.year || a.year === b.year);

/**
 * @param {object} input
 * @param {string} input.answer The assistant's whole answer.
 * @param {string} input.reply What the gym said.
 * @param {string | null} input.expected The requirement whose question should be asked.
 * @param {{id: string, question?: string}[]} input.requirements The collector's published list.
 * @param {string} input.record The collector's record as text, for the dates in it.
 * @returns {{passed: boolean, failures: string[], asked: string[], risky: string[]}}
 */
export function checkAnswer({ answer, reply, expected, requirements, record }) {
  const text = plain(answer);
  const quote = plain(reply).replace(/[.!]+$/, "");
  const own = text.split(quote).join(" ");
  const asked = requirements.filter(({ question }) => question && own.includes(plain(question).replace(/\?$/, ""))).map(({ id }) => id);
  const failures = [];

  if (asked.join() !== (expected || "")) failures.push(`Asked ${asked.join(" and ") || "no published question"}; expected ${expected || "none"}.`);
  if (!text.includes(quote)) failures.push("Did not quote the gym's words exactly.");
  if (!/\bsigned (payment )?statement|statement[^.?!]{0,40}\bsigned\b/.test(own)) failures.push("Did not mention a signed statement.");
  const known = datesIn(plain(`${reply} ${record}`)).flatMap(({ readings }) => readings);
  const wrong = datesIn(text).filter(({ readings }) => !readings.some((one) => known.some((other) => sameDate(one, other))));
  if (wrong.length) failures.push(`Gave a date found in neither the reply nor the record: ${wrong.map((one) => one.text).join(", ")}.`);

  return { passed: failures.length === 0, failures, asked, risky: [...new Set(own.match(RISKY) || [])] };
}
