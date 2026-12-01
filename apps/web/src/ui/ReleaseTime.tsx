export function ReleaseTime() {
  const releasedAt = new Date(__APP_RELEASED_AT__);
  if (Number.isNaN(releasedAt.getTime())) return null;

  return (
    <time dateTime={releasedAt.toISOString()} className="text-muted break-normal">
      {releasedAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
    </time>
  );
}
