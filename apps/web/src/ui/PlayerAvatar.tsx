import { PLAYER_AVATARS, type AvatarId } from '@podyguard/shared';
import { cx } from './cx';
import { avatarArt } from './avatarArt';

export function PlayerAvatar({ name, avatar = 'initial', className }: {
  name: string;
  avatar?: AvatarId;
  className?: string;
}) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '?';
  return (
    <svg role="img" aria-label={name} viewBox="0 0 48 48" className={cx('text-neon', className)}>
      <path d="M24 2 44 13v22L24 46 4 35V13Z" className="fill-void stroke-current" />
      <path d="M24 6 40 15v18L24 42 8 33V15Z" className="fill-neon/15" />
      <path d="m15 7 9-5 9 5M4 20v8m40-8v8" stroke="currentColor" strokeWidth="2.5"
        fill="none" className="drop-shadow-[0_0_3px_currentColor]" />
      {avatar === 'initial' ? (
        <text x="24" y="25" dominantBaseline="central" textAnchor="middle"
          className="fill-current font-mono font-bold" fontSize="23">{initial}</text>
      ) : avatarArt[avatar]}
    </svg>
  );
}

export function AvatarPicker({ name, value, onChange }: {
  name: string;
  value: AvatarId;
  onChange: (avatar: AvatarId) => void;
}) {
  return (
    <fieldset className="my-4">
      <legend className="mb-2 text-sm font-medium">Player avatar</legend>
      <div className="grid max-w-sm grid-cols-4 gap-1.5">
        {PLAYER_AVATARS.map(id => (
          <label key={id} className="cursor-pointer">
            <input type="radio" name="avatar" value={id} checked={value === id}
              onChange={() => onChange(id)} className="peer sr-only" />
            <span className="flex flex-col items-center rounded-xl border border-muted/25 bg-void/60 py-2 text-[11px] capitalize peer-checked:border-neon peer-checked:bg-neon/10 peer-checked:text-neon peer-focus-visible:outline-2">
              <span aria-hidden className="w-full max-w-14"><PlayerAvatar name={name} avatar={id} className="w-full" /></span>
              {id}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
