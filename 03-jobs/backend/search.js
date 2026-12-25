// "Node.js", "NodeJS" and "nodejs" all become "nodejs". "C++" stays "c++".
const clean = (word) => word.toLowerCase().replace(/[^a-z0-9+#]/g, "");

export const toWords = (text) =>
  text.split(/[\s,/()&]+/).map(clean).filter(Boolean);

// FIX 1 and 2: compare whole words, not pieces of text
const buildIndex = (job) => {
  const words = [
    job.title, job.company, job.description, job.type, job.location, ...job.tags
  ].flatMap((text) => {
    const list = toWords(text);
    // "full stack" can also be found as "fullstack"
    const pairs = list.slice(1).map((word, i) => list[i] + word);
    return [...list, ...pairs];
  });
  return [...new Set(words)];
};

export function searchJobs(jobs, query) {
  const terms = toWords(query);
  if (terms.length === 0) return { jobs, match: query.trim() ? "none" : "all" };

  const find = (test) =>
    jobs.filter((job) => {
      const words = buildIndex(job);
      const has = (term) => words.some((word) => test(word, term));
      return terms.every(has) || has(terms.join(""));
    });

  const exact = find((word, term) => word === term);
  if (exact.length > 0) return { jobs: exact, match: "exact" };

  // Nothing exact yet: the user may still be typing. The page says so.
  const similar = find((word, term) => word.startsWith(term));
  return { jobs: similar, match: similar.length > 0 ? "similar" : "none" };
}
