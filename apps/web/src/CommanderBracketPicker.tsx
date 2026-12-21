import { COMMANDER_POOLS, poolLabel, type CommanderPoolId } from '@podyguard/shared';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gameChangerBracket } from './commander-game-changers';
import { GameChangerGallery } from './GameChangerGallery';
import { Button } from './ui/Button';
import { cx } from './ui/cx';

const wizardGuide =
  'https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026';

// Each answer sets a minimum bracket. Pace and intent can place a deck above
// its card-based minimum.
const questions = [
  { id: 'intent', brackets: [1, 2, 3, 4, 5] },
  { id: 'pace', brackets: [1, 2, 3, 4, 5] },
  { id: 'gameChangers' },
  { id: 'combos', brackets: [1, 4] },
  { id: 'landDenial', brackets: [1, 5] },
  { id: 'extraTurns', brackets: [1, 4] },
] as const;

export function CommanderBracketPicker({
  poolId,
  onChange,
  disabled,
  showQuestionnaire = true,
}: {
  poolId?: string;
  onChange: (poolId: CommanderPoolId) => void;
  disabled?: boolean;
  showQuestionnaire?: boolean;
}) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<number[] | null>(null);
  const [gameChangers, setGameChangers] = useState<Set<string>>(() => new Set());
  const question = answers ? questions[answers.length] : undefined;
  const heading = useRef<HTMLParagraphElement>(null);
  const start = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (answers) heading.current?.focus();
  }, [answers]);

  function close() {
    setAnswers(null);
    setGameChangers(new Set());
    start.current?.focus();
  }

  const recommendation = answers && !question
    ? COMMANDER_POOLS.find((pool) => pool.bracket === Math.max(...answers))
    : undefined;

  return (
    <div className="space-y-2" role="group" aria-label={t('bracketPicker.label')}>
      <div className="flex flex-wrap gap-1.5">
        {showQuestionnaire ? (
          <button
            ref={start}
            type="button"
            disabled={disabled}
            aria-expanded={answers !== null}
            className="min-h-8 rounded-lg border border-neon/50 px-2 text-xs font-semibold text-neon hover:bg-neon/10 disabled:opacity-45"
            onClick={() => (answers ? close() : setAnswers([]))}
          >
            {t('bracketPicker.start')}
          </button>
        ) : null}
        {COMMANDER_POOLS.map((pool) => (
          <button
            key={pool.id}
            type="button"
            disabled={disabled}
            title={pool.label}
            aria-pressed={poolId === pool.id}
            className={cx(
              'min-h-8 rounded-lg border px-2 font-mono text-xs tracking-wide disabled:opacity-45',
              poolId === pool.id
                ? 'border-neon/60 bg-neon/15 text-neon'
                : 'border-muted/20 text-muted hover:border-muted/35 hover:text-ink',
            )}
            onClick={() => {
              setAnswers(null);
              setGameChangers(new Set());
              onChange(pool.id);
            }}
          >
            {pool.short}
          </button>
        ))}
      </div>
      {showQuestionnaire && answers ? (
        <div className="space-y-2 rounded-xl border border-neon/25 bg-void/70 p-3">
          {question ? (
            <>
              <p className="text-xs text-muted">
                {t('bracketPicker.progress', { current: answers.length + 1, total: questions.length })}
              </p>
              <p ref={heading} tabIndex={-1} className="text-sm font-semibold">
                {t(`bracketPicker.questions.${question.id}.title`)}
              </p>
              {question.id === 'gameChangers' ? (
                <>
                  <GameChangerGallery
                    selected={gameChangers}
                    disabled={disabled}
                    onToggle={(name) => setGameChangers((current) => {
                      const next = new Set(current);
                      if (next.has(name)) next.delete(name);
                      else next.add(name);
                      return next;
                    })}
                  />
                  <Button
                    variant="neon"
                    size="sm"
                    disabled={disabled}
                    onClick={() => setAnswers([...answers, gameChangerBracket(gameChangers)])}
                  >
                    {t('bracketPicker.continue')}
                  </Button>
                </>
              ) : (
                <div className="grid gap-1.5">
                  {question.brackets.map((bracket, index) => (
                    <Button
                      key={bracket}
                      variant="ghost"
                      size="sm"
                      className="justify-start whitespace-normal py-2 text-left"
                      disabled={disabled}
                      onClick={() => setAnswers([...answers, bracket])}
                    >
                      {t(`bracketPicker.questions.${question.id}.options.${index}`)}
                    </Button>
                  ))}
                </div>
              )}
            </>
          ) : recommendation ? (
            <>
              <p ref={heading} tabIndex={-1} className="text-sm font-semibold">
                {t('bracketPicker.recommendation', {
                  bracket: poolLabel(recommendation.id),
                  name: t(`bracketPicker.names.${recommendation.bracket}`),
                })}
              </p>
              <p className="text-xs text-muted">
                {t(`bracketPicker.results.${recommendation.bracket}`)}
              </p>
              <p className="text-xs text-muted">{t('bracketPicker.tableConversation')}</p>
              <a className="block text-xs text-neon underline" href={wizardGuide} target="_blank" rel="noreferrer">
                {t('bracketPicker.officialGuide')}
              </a>
            </>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            {answers.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => setAnswers(answers.slice(0, -1))}>
                {t('bracketPicker.back')}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={close}>
              {t('bracketPicker.cancel')}
            </Button>
            {recommendation ? (
              <Button variant="neon" size="sm" disabled={disabled} onClick={() => {
                close();
                onChange(recommendation.id);
              }}>
                {t('bracketPicker.apply', { bracket: poolLabel(recommendation.id) })}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
