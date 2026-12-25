import { HighlightText } from "./HighlightText";
import {
  BookmarkIcon,
  BriefcaseIcon,
  ClockIcon,
  MapPinIcon
} from "./Icons";

const AVATAR_COLORS = [
  "linear-gradient(135deg, #6366f1, #8b5cf6)",
  "linear-gradient(135deg, #0ea5e9, #2563eb)",
  "linear-gradient(135deg, #10b981, #059669)",
  "linear-gradient(135deg, #f59e0b, #d97706)",
  "linear-gradient(135deg, #ec4899, #db2777)"
];

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

// The server sends a real date. The page works out "2 days ago".
function timeAgo(date) {
  const hours = Math.round((new Date(date) - Date.now()) / 3_600_000);
  if (hours > -24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (days > -30) return relative.format(days, "day");
  if (days > -365) return relative.format(Math.round(days / 30), "month");
  return relative.format(Math.round(days / 365), "year");
}

export function JobCard({ job, searchQuery, match, onToggleSave }) {
  const initials = job.company
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const avatarBg = AVATAR_COLORS[job.id % AVATAR_COLORS.length];

  return (
    <article className={`job-card ${job.isSaved ? "job-card--saved" : ""}`}>
      <div className="job-card__header">
        <div className="job-card__identity">
          <div className="company-avatar" style={{ background: avatarBg }}>
            {initials}
          </div>
          <div>
            <h2 className="job-title">
              <HighlightText text={job.title} query={searchQuery} match={match} />
            </h2>
            <p className="company-name">
              <HighlightText text={job.company} query={searchQuery} match={match} />
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`save-btn ${job.isSaved ? "save-btn--active" : ""}`}
          onClick={() => onToggleSave(job.id, !job.isSaved)}
          aria-label={job.isSaved ? "Unsave job" : "Save job"}
          title={job.isSaved ? "Remove from saved jobs" : "Save job"}
        >
          <BookmarkIcon size={18} filled={job.isSaved} />
          <span>{job.isSaved ? "Saved" : "Save"}</span>
        </button>
      </div>

      <div className="job-meta">
        <span className="meta-item">
          <MapPinIcon size={15} />
          <HighlightText text={job.location} query={searchQuery} match={match} />
        </span>
        <span className="meta-item">
          <BriefcaseIcon size={15} />
          <HighlightText text={job.type} query={searchQuery} match={match} />
        </span>
        <span className="salary-pill">{job.salary}</span>
      </div>

      <p className="job-description">
        <HighlightText text={job.description} query={searchQuery} match={match} />
      </p>

      <div className="job-card__footer">
        <div className="tag-list">
          {job.tags.map((tag) => (
            <span key={tag} className="tag">
              <HighlightText text={tag} query={searchQuery} match={match} />
            </span>
          ))}
        </div>

        <span className="posted-at">
          <ClockIcon size={13} />
          {timeAgo(job.postedAt)}
        </span>
      </div>
    </article>
  );
}
