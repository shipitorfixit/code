import { useState, useEffect, useCallback, useRef } from "react";
import { useDebounce } from "./hooks/useDebounce";
import { JobCard } from "./components/JobCard";
import { Pagination } from "./components/Pagination";
import {
  BookmarkIcon,
  CloseIcon,
  MapPinIcon,
  SearchIcon
} from "./components/Icons";

const JOBS_PER_PAGE = 6;

export default function App() {
  const [searchInput, setSearchInput] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [viewMode, setViewMode] = useState("all"); // "all" | "saved"
  const [page, setPage] = useState(1);

  const [jobs, setJobs] = useState([]);
  const [locations, setLocations] = useState([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [savedCount, setSavedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [match, setMatch] = useState("all");
  const [saveError, setSaveError] = useState("");
  const lastRequest = useRef(null);

  const debouncedSearch = useDebounce(searchInput, 220);

  const fetchJobs = useCallback(async () => {
    // FIX 3: a new search cancels the old one, so a late answer cannot win
    lastRequest.current?.abort();
    const request = new AbortController();
    lastRequest.current = request;

    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        q: debouncedSearch,
        location: locationFilter,
        savedOnly: String(viewMode === "saved"),
        page: String(page),
        limit: String(JOBS_PER_PAGE)
      });

      const response = await fetch(`/api/jobs?${params.toString()}`, {
        signal: request.signal
      });
      if (!response.ok) {
        throw new Error("Failed to load jobs");
      }

      const data = await response.json();
      setJobs(data.jobs);
      setMatch(data.match);
      setTotalJobs(data.total);
      setTotalPages(data.totalPages);
      setLocations(data.locations);
      setSavedCount(data.savedCount);
    } catch (err) {
      if (request.signal.aborted) return;
      setError(err.message || "Something went wrong fetching jobs.");
    } finally {
      if (!request.signal.aborted) setIsLoading(false);
    }
  }, [debouncedSearch, locationFilter, viewMode, page]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleSearchChange = (e) => {
    setSearchInput(e.target.value);
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setPage(1);
  };

  const handleLocationChange = (e) => {
    setLocationFilter(e.target.value);
    setPage(1);
  };

  const handleViewChange = (mode) => {
    setViewMode(mode);
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleSave = async (jobId, saved) => {
    setSaveError("");
    try {
      const response = await fetch(`/api/jobs/${jobId}/saved`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saved })
      });
      if (!response.ok) throw new Error("Failed to update saved state");

      const result = await response.json();
      setSavedCount(result.savedCount);

      if (viewMode === "saved" && !result.isSaved) {
        // Refetch so pagination adjusts if an item is unsaved in Saved view
        fetchJobs();
      } else {
        setJobs((prevJobs) =>
          prevJobs.map((job) =>
            job.id === jobId ? { ...job, isSaved: result.isSaved } : job
          )
        );
      }
    } catch (err) {
      console.error(err);
      setSaveError("We could not save this change. Please try again.");
    }
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setLocationFilter("all");
    setViewMode("all");
    setPage(1);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar__inner">
          <div className="brand">
            <div className="brand__logo">R</div>
            <div>
              <span className="brand__name">RoleRadar</span>
              <span className="brand__tag">Tech Careers</span>
            </div>
          </div>

          <div className="view-tabs" role="tablist" aria-label="Job views">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "all"}
              className={`view-tab ${viewMode === "all" ? "view-tab--active" : ""}`}
              onClick={() => handleViewChange("all")}
            >
              All Roles
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "saved"}
              className={`view-tab ${viewMode === "saved" ? "view-tab--active" : ""}`}
              onClick={() => handleViewChange("saved")}
            >
              <BookmarkIcon size={15} filled={savedCount > 0} />
              <span>Saved</span>
              <span className="badge-count">{savedCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container main-content">
        <section className="hero">
          <h1 className="hero__title">Find your next engineering role</h1>
          <p className="hero__subtitle">
            Search in real time across titles, skills, companies, and locations.
          </p>

          <div className="search-bar">
            <div className="search-input-wrap">
              <span className="input-icon">
                <SearchIcon size={18} />
              </span>
              <input
                type="text"
                className="search-input"
                placeholder="Search by role, skill, or company (e.g. React, Node, Austin)..."
                value={searchInput}
                onChange={handleSearchChange}
                aria-label="Search jobs"
              />
              {searchInput && (
                <button
                  type="button"
                  className="clear-btn"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                >
                  <CloseIcon size={16} />
                </button>
              )}
            </div>

            <div className="location-select-wrap">
              <span className="input-icon">
                <MapPinIcon size={17} />
              </span>
              <select
                className="location-select"
                value={locationFilter}
                onChange={handleLocationChange}
                aria-label="Filter by location"
              >
                <option value="all">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="results-section">
          <div className="results-toolbar">
            <p className="results-count">
              {isLoading ? (
                "Searching roles..."
              ) : (
                <>
                  Showing <strong>{jobs.length}</strong> of{" "}
                  <strong>{totalJobs}</strong>{" "}
                  {viewMode === "saved" ? "saved " : ""}
                  {totalJobs === 1 ? "job" : "jobs"}
                  {debouncedSearch.trim() && (
                    <>
                      {" "}
                      for <span className="query-pill">"{debouncedSearch.trim()}"</span>
                    </>
                  )}
                </>
              )}
            </p>

            {(searchInput || locationFilter !== "all" || viewMode === "saved") && (
              <button
                type="button"
                className="reset-link"
                onClick={handleResetFilters}
              >
                Reset filters
              </button>
            )}
          </div>

          {match === "similar" && !isLoading && !error && (
            <p className="match-note">
              No exact match for "{debouncedSearch.trim()}". Showing words that
              start with it.
            </p>
          )}
          {saveError && (
            <p className="match-note" role="alert">
              {saveError}
            </p>
          )}

          {error && (
            <div className="state-card state-card--error">
              <p>{error}</p>
              <button type="button" className="btn-primary" onClick={fetchJobs}>
                Try Again
              </button>
            </div>
          )}

          {!error && isLoading && (
            <div className="jobs-grid">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="skeleton-card" />
              ))}
            </div>
          )}

          {!error && !isLoading && jobs.length === 0 && (
            <div className="state-card">
              <h3>
                {viewMode === "saved"
                  ? "No saved jobs match your filters"
                  : "No matching jobs found"}
              </h3>
              <p>
                {viewMode === "saved"
                  ? "Bookmark jobs you are interested in to keep track of them here."
                  : "Try adjusting your search keywords or selecting another location."}
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={handleResetFilters}
              >
                Show All Jobs
              </button>
            </div>
          )}

          {!error && !isLoading && jobs.length > 0 && (
            <>
              <div className="jobs-grid">
                {jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    searchQuery={debouncedSearch}
                    match={match}
                    onToggleSave={handleToggleSave}
                  />
                ))}
              </div>

              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </>
          )}
        </section>
      </main>
    </div>
  );
}
