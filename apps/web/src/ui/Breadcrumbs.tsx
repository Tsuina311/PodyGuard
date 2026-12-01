import { ChevronRight } from 'lucide-react';
import { Link, type To } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cx } from './cx';

export type BreadcrumbItem = {
  label: string;
  to?: To;
  state?: unknown;
  onClick?: () => void;
};

export function Breadcrumbs({ items, className }: {
  items: readonly BreadcrumbItem[];
  className?: string;
}) {
  const { t } = useTranslation();
  const actionClass = 'inline-flex min-h-11 items-center rounded-md px-1 text-muted hover:text-neon focus-visible:outline-2 focus-visible:outline-neon focus-visible:outline-offset-2';

  return (
    <nav aria-label={t('breadcrumbs.label')} className={cx('min-w-0 text-xs', className)}>
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-0">
        {items.map((item, index) => (
          <li key={index} className="flex min-w-0 items-center gap-1">
            {index > 0 ? <ChevronRight size={12} aria-hidden className="shrink-0 text-muted/50" /> : null}
            {index === items.length - 1 ? (
              <span aria-current="page" className="inline-flex min-h-11 items-center px-1 font-semibold text-ink">{item.label}</span>
            ) : item.to ? (
              <Link to={item.to} state={item.state} onClick={item.onClick} className={actionClass}>{item.label}</Link>
            ) : item.onClick ? (
              <button type="button" className={actionClass} onClick={item.onClick}>{item.label}</button>
            ) : (
              <span className="inline-flex min-h-11 items-center px-1 text-muted">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
