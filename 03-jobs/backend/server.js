import { randomUUID } from "node:crypto";
import express from "express";
import { jobsData } from "./data/jobs.js";
import { searchJobs } from "./search.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

// FIX 5: one saved list for each visitor, not one list for everybody
const savedByVisitor = new Map();

function savedFor(req, res) {
  let visitor = /(?:^|; )visitor=([\w-]+)/.exec(req.headers.cookie || "")?.[1];
  if (!savedByVisitor.has(visitor)) {
    visitor = randomUUID();
    savedByVisitor.set(visitor, new Set());
    res.cookie("visitor", visitor, { httpOnly: true, sameSite: "lax" });
  }
  return savedByVisitor.get(visitor);
}

// GET /api/jobs - Search, filter by location, savedOnly, and paginate
app.get("/api/jobs", (req, res) => {
  const savedJobIds = savedFor(req, res);
  const {
    q = "",
    location = "all",
    savedOnly = "false",
    page = "1",
    limit = "6"
  } = req.query;

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(50, parseInt(limit, 10) || 6));
  const filterSaved = savedOnly === "true";

  // Extract unique sorted locations for the filter dropdown
  const locations = Array.from(new Set(jobsData.map((job) => job.location))).sort();

  const listed = jobsData.filter(
    (job) =>
      (!filterSaved || savedJobIds.has(job.id)) &&
      (location === "all" || job.location === location)
  );
  const { jobs: filteredJobs, match } = searchJobs(listed, String(q));

  const total = filteredJobs.length;
  const totalPages = Math.max(1, Math.ceil(total / parsedLimit));
  const safePage = Math.min(parsedPage, totalPages);
  const startIndex = (safePage - 1) * parsedLimit;

  const paginatedJobs = filteredJobs
    .slice(startIndex, startIndex + parsedLimit)
    .map((job) => ({
      ...job,
      isSaved: savedJobIds.has(job.id)
    }));

  res.json({
    jobs: paginatedJobs,
    total,
    match,
    page: safePage,
    limit: parsedLimit,
    totalPages,
    locations,
    savedCount: savedJobIds.size
  });
});

// FIX 4: the browser says what it wants, "saved" or "not saved".
// Sending the same request twice gives the same result.
app.put("/api/jobs/:id/saved", (req, res) => {
  const savedJobIds = savedFor(req, res);
  const jobId = Number(req.params.id);
  const { saved } = req.body;

  if (!jobsData.some((job) => job.id === jobId)) {
    return res.status(404).json({ error: "Job not found" });
  }
  if (typeof saved !== "boolean") {
    return res.status(400).json({ error: "saved must be true or false" });
  }

  if (saved) savedJobIds.add(jobId);
  else savedJobIds.delete(jobId);

  res.json({ id: jobId, isSaved: saved, savedCount: savedJobIds.size });
});

app.listen(PORT, () => {
  console.log(`Job Search API running on http://localhost:${PORT}`);
});
