import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from './Button';
import { QuizBoundary } from '../artwork-quiz/QuizBoundary';
import type { PreparedQuiz } from '../artwork-quiz/preparation';
import { Brand } from './Brand';
import {
  ExplodingSentence,
  LETTER_MOTIONS,
  randomLetterMotion,
  type LetterMotion,
} from './ExplodingSentence';
import { ThemeToggle } from './ThemeToggle';
import { cx } from './cx';

const loadQuiz = () => import('../artwork-quiz/ArtworkQuiz');
const ArtworkQuiz = lazy(loadQuiz);

export function ServerWakeScreen({ switchable = false, initiallyPlaying = false, serverReady = false, onGameOpen, onEnter }: {
  switchable?: boolean; initiallyPlaying?: boolean; serverReady?: boolean;
  onGameOpen?: (open: boolean) => void; onEnter?: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [playing, setPlaying] = useState(initiallyPlaying);
  const [roundComplete, setRoundComplete] = useState(false);
  const [prepared, setPrepared] = useState<PreparedQuiz | null>(null);
  const [preparationFailed, setPreparationFailed] = useState(false);
  const [motion, setMotion] = useState<LetterMotion>(() =>
    switchable ? 'fly' : randomLetterMotion(),
  );

  useEffect(() => {
    let active = true;
    void loadQuiz().catch(() => undefined);
    void import('../artwork-quiz/preparation').then(module => {
      if (active) setPrepared(module.prepareQuiz());
    }).catch(() => { if (active) setPreparationFailed(true); });
    return () => { active = false; };
  }, []);

  function enterApplication() {
    if (!serverReady) return;
    // Drop the rotated canvas immediately, including when a parent retains this screen.
    setPlaying(false);
    setRoundComplete(false);
    onGameOpen?.(false);
    const orientation = window.screen.orientation as (ScreenOrientation & {
      lock?: (orientation: 'portrait') => Promise<void>;
    }) | undefined;
    const unlock = () => {
      try { orientation?.unlock?.(); } catch { /* The document may already be navigating. */ }
    };
    try {
      if (orientation?.lock) void orientation.lock('portrait').catch(unlock);
      else unlock();
    } catch { unlock(); }
    // Orientation support must never delay entry to the application.
    if (onEnter) onEnter();
    else navigate('/');
  }

  if (playing) return <section className="artwork-quiz-screen bg-deep-space z-[80]">
    <header className="artwork-quiz-header z-10 mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-3">
      <div role="status" className="flex items-center gap-2 text-xs text-muted">
        <span aria-hidden className={cx('size-2 rounded-full', serverReady ? 'bg-emerald-400' : 'bg-neon')} />
        {t(serverReady ? 'artQuiz.backendReady' : 'artQuiz.backendLoading')}
      </div>
      <div className="flex items-center gap-2">
        {(serverReady || roundComplete) && <Button size="sm" disabled={!serverReady}
          onClick={enterApplication}>{t('artQuiz.enter')}</Button>}
        <Button size="sm" variant="glass" onClick={() => {
          if (initiallyPlaying) navigate('/');
          else { setPlaying(false); setRoundComplete(false); onGameOpen?.(false); }
        }}>{t('artQuiz.close')}</Button>
        <ThemeToggle />
      </div>
    </header>
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
    <QuizBoundary fallback={<p role="alert" className="text-center text-sm text-muted">{t('artQuiz.gameUnavailable')}</p>}>
      <Suspense fallback={<p role="status" className="text-center text-sm text-muted">{t('artQuiz.loadingGame')}</p>}>
        {prepared ? <ArtworkQuiz prepared={prepared} onRoundCompleteChange={setRoundComplete} />
          : <p role={preparationFailed ? 'alert' : 'status'} className="text-center text-sm text-muted">{t(preparationFailed ? 'artQuiz.gameUnavailable' : 'artQuiz.loadingGame')}</p>}
      </Suspense>
    </QuizBoundary>
    </div>
  </section>;

  return (
    <section className="bg-deep-space fixed inset-0 z-[80] flex flex-col items-center justify-center px-6 text-center">
      <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))]">
        <ThemeToggle />
      </div>
      {switchable ? (
        <div className="absolute top-1/2 right-3 z-30 flex -translate-y-1/2 flex-col gap-2">
          {LETTER_MOTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={motion === option}
              className={cx(
                'rounded-md border px-2 py-1 font-mono text-[0.7rem] capitalize',
                motion === option
                  ? 'border-neon/60 text-neon'
                  : 'border-muted/30 text-muted',
              )}
              onClick={() => setMotion(option)}
            >
              {option}
            </button>
          ))}
        </div>
      ) : null}
      <Brand className="mb-8" />
      <h1
        className="font-display mb-3 text-3xl font-bold tracking-tight select-none"
        aria-label={t('wake.title')}
      >
        <ExplodingSentence key={motion} text={t('wake.title')} motion={motion} />
      </h1>
      <p className="text-muted max-w-sm text-sm leading-relaxed select-none">
        <ExplodingSentence key={motion} text={t('wake.message')} motion={motion} />
      </p>
      <Button variant="glass" className="mt-8" onClick={() => { onGameOpen?.(true); setPlaying(true); }}>{t('artQuiz.play')}</Button>
    </section>
  );
}
