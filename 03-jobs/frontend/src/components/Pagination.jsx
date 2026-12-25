import { ChevronLeftIcon, ChevronRightIcon } from "./Icons";

export function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav className="pagination" aria-label="Search results pagination">
      <button
        type="button"
        className="page-btn page-btn--nav"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
      >
        <ChevronLeftIcon size={16} />
        <span>Previous</span>
      </button>

      <div className="page-numbers">
        {pages.map((pageNum) => (
          <button
            key={pageNum}
            type="button"
            className={`page-btn ${
              pageNum === currentPage ? "page-btn--active" : ""
            }`}
            onClick={() => onPageChange(pageNum)}
            aria-current={pageNum === currentPage ? "page" : undefined}
          >
            {pageNum}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="page-btn page-btn--nav"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
      >
        <span>Next</span>
        <ChevronRightIcon size={16} />
      </button>
    </nav>
  );
}
