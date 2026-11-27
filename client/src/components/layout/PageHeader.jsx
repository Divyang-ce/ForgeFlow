
import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

function PageHeader({
  title,
  description,
  breadcrumbs = [],
  actions,
}) {
  return (
    <header className="mb-6 flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-start lg:items-center">
      {/* Page Information */}
      <div className="min-w-0 flex-1">
        {/* Breadcrumbs */}
        <nav
          aria-label="Breadcrumb"
          className="mb-2"
        >
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ff-text-muted)]">
            <li className="flex items-center gap-1">
              <Home size={13} aria-hidden="true" />

              <Link
                to="/dashboard"
                className="transition-colors hover:text-[var(--ff-primary)]"
              >
                Home
              </Link>
            </li>

            {breadcrumbs.map((crumb, index) => (
              <li
                key={`${crumb}-${index}`}
                className="flex min-w-0 items-center gap-2"
              >
                <ChevronRight
                  size={13}
                  aria-hidden="true"
                  className="shrink-0"
                />

                <span className="break-words">
                  {crumb}
                </span>
              </li>
            ))}
          </ol>
        </nav>

        {/* Page Title */}
        <h1 className="break-words text-2xl font-bold tracking-tight text-[var(--ff-text)] sm:text-3xl">
          {title}
        </h1>

        {/* Page Description */}
        {description && (
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-[var(--ff-text-muted)]">
            {description}
          </p>
        )}
      </div>

      {/* Page Actions */}
      {actions && (
        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {actions}
        </div>
      )}
    </header>
  );
}

export default PageHeader;

