import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { answerPositions, answerStats, drawQuestions, mistakes, newQuestionHistory, QUIZ_RULES, recordAnswer, scoreAnswer } from './engine';
import { loadArtwork, preloadRoundArtwork } from './images';
import { loadQuizProgress, saveQuizProgress } from './storage';
import { QUIZ_QUESTIONS } from './questions';
import type { QuizAnswer, QuizCard, QuizQuestion } from './types';
import type { PreparedQuiz } from './preparation';

/** Loaded lazily from the existing wake screen: the quiz never controls health polling. */
export default function ArtworkQuiz({ prepared, onRoundCompleteChange }: {
  prepared?: PreparedQuiz; onRoundCompleteChange?: (complete: boolean) => void;
} = {}) {
  const { t } = useTranslation();
  const [progress, setProgress] = useState(loadQuizProgress);
  const [initial] = useState(() => {
    if (prepared) return { questions: prepared.questions, history: {
      seen: new Set(prepared.history.seen), failed: new Set(prepared.history.failed), lastCards: new Set(prepared.history.lastCards),
    } };
    const history = newQuestionHistory();
    return { history, questions: drawQuestions(QUIZ_QUESTIONS, history, progress) };
  });
  const history = useRef(initial.history);
  const upcoming = useRef<{ round: number; questions: QuizQuestion[] } | null>(null);
  const [round, setRound] = useState(1);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [roundStart, setRoundStart] = useState(0);
  const [questions, setQuestions] = useState(initial.questions);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const reviewArea = useRef<HTMLDivElement>(null);
  const answerLock = useRef(false);
  const consecutiveImageFailures = useRef(0);
  const roundAnswers = answers.slice(roundStart);
  const complete = roundAnswers.length === QUIZ_RULES.questionsPerRound && selected === null;
  const question = questions[index];
  const stats = answerStats(answers);
  const roundStats = answerStats(roundAnswers);
  const roundMistakes = mistakes(roundAnswers);

  useEffect(() => {
    if (reviewArea.current) reviewArea.current.scrollTop = 0;
  }, [reviewIndex]);

  useEffect(() => {
    onRoundCompleteChange?.(complete);
  }, [complete, onRoundCompleteChange]);

  useEffect(() => {
    void preloadRoundArtwork(questions);
  }, [questions]);

  useEffect(() => {
    if (upcoming.current?.round === round + 1) return;
    const next = drawQuestions(QUIZ_QUESTIONS, history.current, progress);
    upcoming.current = { round: round + 1, questions: next };
    void preloadRoundArtwork(next);
  }, [round, progress]);

  useEffect(() => {
    if (!selected) return;
    const timer = window.setTimeout(() => {
      if (roundAnswers.length < QUIZ_RULES.questionsPerRound) setIndex(value => value + 1);
      setSelected(null);
      answerLock.current = false;
    }, QUIZ_RULES.feedbackMs);
    return () => window.clearTimeout(timer);
  }, [selected, roundAnswers.length]);

  function answer(card: QuizCard, responseTimeMs: number) {
    if (!question || answerLock.current || complete) return;
    answerLock.current = true;
    consecutiveImageFailures.current = 0;
    const correct = card.scryfallId === question.correctCard.scryfallId;
    const result: QuizAnswer = {
      questionId: question.id, selectedCardId: card.scryfallId, correct,
      responseTimeMs, scoreDelta: scoreAnswer(correct, responseTimeMs),
    };
    const nextProgress = recordAnswer(progress, result, stats.score + result.scoreDelta);
    saveQuizProgress(nextProgress);
    setProgress(nextProgress);
    setSelected(card.scryfallId);
    setAnswers(current => [...current, result]);
  }

  function skip(failed: QuizQuestion) {
    history.current.failed.add(failed.id);
    consecutiveImageFailures.current++;
    if (consecutiveImageFailures.current >= 3) {
      setQuestions(current => current.slice(0, index));
      return;
    }
    // Exclude the entire selected round, including previously failed images.
    const replacement = drawQuestions(QUIZ_QUESTIONS, history.current, progress, 1, Math.random, Date.now(), questions.map(q => q.id))[0];
    setQuestions(current => {
      const next = [...current];
      if (replacement) next[index] = replacement;
      else next.splice(index);
      return next;
    });
  }

  function nextRound() {
    setQuestions(upcoming.current?.round === round + 1
      ? upcoming.current.questions : drawQuestions(QUIZ_QUESTIONS, history.current, progress));
    upcoming.current = null;
    setRound(value => value + 1);
    setRoundStart(answers.length);
    setIndex(0);
    setReviewIndex(0);
    setReviewing(false);
    setSelected(null);
    answerLock.current = false;
  }

  const formatSeconds = (ms: number) => t('artQuiz.seconds', { value: (ms / 1000).toFixed(1) });
  return <div className="artwork-quiz-body text-left">
    <div className="artwork-quiz-stats flex shrink-0 items-center justify-between gap-3 text-xs text-muted" aria-live="polite">
      <span>{t('artQuiz.score')} <strong className="ml-1 font-mono text-lg tabular-nums text-neon">{stats.score}</strong></span>
      <span>{t('artQuiz.streak', { count: stats.streak })}</span>
      <span>{t('artQuiz.round', { count: round })} · {Math.min(roundAnswers.length + 1, 10)}/10</span>
    </div>
    {complete ? <section className="artwork-quiz-summary" aria-label={t(reviewing ? 'artQuiz.review' : 'artQuiz.summary')}>
      {!reviewing && <>
      <h1 className="font-display shrink-0 text-lg font-bold text-ink">{t('artQuiz.roundComplete', { count: round })}</h1>
      <dl className="artwork-quiz-summary-stats grid shrink-0 grid-cols-5 gap-2 rounded-xl border border-muted/20 bg-void/50 p-2 text-sm">
        {[
          [t('artQuiz.score'), stats.score],
          [t('artQuiz.roundPoints'), `${roundStats.score > 0 ? '+' : ''}${roundStats.score}`],
          [t('artQuiz.correct'), `${roundStats.correct}/10`],
          [t('artQuiz.accuracy'), `${roundStats.accuracy}%`],
          [t('artQuiz.average'), formatSeconds(roundStats.averageResponseTimeMs)],
          [t('artQuiz.bestStreak'), stats.bestStreak],
          [t('artQuiz.personalBest'), progress.personalBest ?? stats.score],
          [t('artQuiz.sessionAccuracy'), `${stats.accuracy}%`],
          [t('artQuiz.sessionAverage'), formatSeconds(stats.averageResponseTimeMs)],
        ].map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-semibold tabular-nums text-ink">{value}</dd></div>)}
      </dl>
      </>}
      {reviewing && <div ref={reviewArea} className="artwork-quiz-review artwork-quiz-review-screen">
        <h2 className="font-display flex items-center justify-between gap-3 text-sm font-semibold text-ink">
          {t('artQuiz.review')}
          <span aria-live="polite" className="text-xs font-normal tabular-nums text-muted">{t('artQuiz.reviewPosition', { current: reviewIndex + 1, total: roundMistakes.length })}</span>
        </h2>
        {roundMistakes.slice(reviewIndex, reviewIndex + 1).map(result => {
          const item = QUIZ_QUESTIONS.find(q => q.id === result.questionId)!;
          return <article key={item.id} className="artwork-quiz-review-item rounded-2xl border border-muted/20 bg-void/40 p-3">
            <h3 className="text-center text-lg font-semibold text-ink">{item.affirmation}</h3>
            <div className="artwork-quiz-review-cards grid grid-cols-2 gap-3">
              {[item.correctCard, item.incorrectCard].map((card, cardIndex) => <div className="artwork-quiz-review-card" key={card.scryfallId}>
                <p className={cx(
                  'self-start rounded-md border px-2 py-1 font-semibold',
                  cardIndex === 0 ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-400' : 'border-red-400/40 bg-red-400/10 text-red-400',
                )}>
                  {t(cardIndex === 0 ? 'artQuiz.correctAnswer' : 'artQuiz.yourAnswer')}
                </p>
                <ReviewCard card={card} />
              </div>)}
            </div>
            <div className="artwork-quiz-review-explanation">
              <p className="text-sm leading-relaxed text-ink">{item.explanation}</p>
              <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-neon underline">{t('artQuiz.source')}</a>
            </div>
          </article>;
        })}
      </div>}
      <div className="artwork-quiz-review-actions flex shrink-0 items-center gap-2">
        {!reviewing && roundMistakes.length > 0 && <Button size="sm" variant="glass" onClick={() => setReviewing(true)}>{t('artQuiz.review')}</Button>}
        {reviewing && <>
          <Button size="sm" variant="glass"
            onClick={() => { if (reviewIndex === 0) setReviewing(false); else setReviewIndex(value => value - 1); }}>{t('artQuiz.previous')}</Button>
          <Button size="sm" variant="glass" disabled={reviewIndex === roundMistakes.length - 1}
            onClick={() => setReviewIndex(value => Math.min(roundMistakes.length - 1, value + 1))}>{t('artQuiz.next')}</Button>
        </>}
        <Button className="ml-auto" size="sm" onClick={nextRound}>{t('artQuiz.nextRound')}</Button>
      </div>
    </section> : question ? <ArtworkQuestion key={`${question.id}-${retry}`} question={question} selected={selected}
      onAnswer={answer} onFailure={() => skip(question)} /> : <div role="status" className="py-10 text-center">
      <p className="mb-4 text-sm text-muted">{t('artQuiz.imagesUnavailable')}</p>
      <Button variant="glass" onClick={() => {
        consecutiveImageFailures.current = 0;
        history.current.failed.clear();
        const remaining = drawQuestions(QUIZ_QUESTIONS, history.current, progress, 10 - roundAnswers.length);
        setQuestions(remaining); setIndex(0); setRetry(value => value + 1);
      }}>{t('artQuiz.retryImages')}</Button>
    </div>}
  </div>;
}

function ReviewCard({ card }: { card: QuizCard }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  return <>
    <p className="mb-2 text-xs text-ink">{card.name}</p>
    {!failed && <img src={card.cardImageUrl} alt={card.name} loading="lazy" onError={() => setFailed(true)} className="h-auto w-full rounded-lg" />}
    {card.backImageUrl && <img src={card.backImageUrl} alt={`${card.name} (${t('artQuiz.reverse')})`} loading="lazy" className="mt-2 h-auto w-full rounded-lg" />}
    <a className="mt-2 inline-block text-xs text-neon underline" href={card.sourceUrl} target="_blank" rel="noreferrer">{t('artQuiz.fullCard')}</a>
  </>;
}

export function ArtworkQuestion({ question, selected, onAnswer, onFailure }: {
  question: QuizQuestion; selected: string | null;
  onAnswer: (card: QuizCard, elapsed: number) => void; onFailure: () => void;
}) {
  const { t } = useTranslation();
  const [cards] = useState(() => answerPositions(question));
  const [loaded, setLoaded] = useState(false);
  const [visibleImages, setVisibleImages] = useState(0);
  const [ready, setReady] = useState(false);
  const cardArea = useRef<HTMLDivElement>(null);
  const startedAt = useRef<number | null>(null);
  const locked = useRef(false);
  const failed = useRef(false);
  const failureRef = useRef(onFailure);
  failureRef.current = onFailure;
  const fail = () => {
    if (failed.current) return;
    failed.current = true;
    failureRef.current();
  };

  useEffect(() => {
    let active = true;
    void Promise.all(cards.map(card => loadArtwork(card.artUrl))).then(() => {
      if (active) setLoaded(true);
    }, () => { if (active) fail(); });
    return () => { active = false; };
  }, [cards]);

  useEffect(() => {
    if (!loaded || visibleImages === 3) return;
    const timer = window.setTimeout(fail, 12_000);
    return () => window.clearTimeout(timer);
  }, [loaded, visibleImages]);

  useEffect(() => {
    if (visibleImages !== 3) return;
    let frame = 0;
    let secondFrame = 0;
    let inView = typeof IntersectionObserver === 'undefined';
    const begin = () => {
      if (!inView || document.visibilityState === 'hidden' || startedAt.current !== null) return;
      frame = requestAnimationFrame(() => {
        secondFrame = requestAnimationFrame(() => {
          if (!inView || document.visibilityState === 'hidden' || startedAt.current !== null) return;
          startedAt.current = performance.now();
          setReady(true);
        });
      });
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      inView = entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.99);
      begin();
    }, { threshold: [0, 0.99, 1] });
    if (cardArea.current) observer?.observe(cardArea.current);
    begin();
    document.addEventListener('visibilitychange', begin);
    return () => {
      cancelAnimationFrame(frame); cancelAnimationFrame(secondFrame);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', begin);
    };
  }, [visibleImages]);

  const choose = (position: number) => {
    if (!ready || locked.current || selected || startedAt.current === null || document.visibilityState === 'hidden') return;
    locked.current = true;
    onAnswer(cards[position]!, Math.max(0, performance.now() - startedAt.current));
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const position = ['ArrowLeft', '1'].includes(event.key) ? 0 : ['ArrowRight', '2'].includes(event.key) ? 1 : -1;
      if (position < 0) return;
      event.preventDefault(); chooseRef.current(position);
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  return <section className="artwork-quiz-question" aria-label={t('artQuiz.question')}>
    <div ref={cardArea} className="artwork-quiz-choices" aria-busy={!ready}>
      <h1 className="artwork-quiz-prompt font-display text-center font-bold text-ink">{loaded ? question.affirmation : '\u00a0'}</h1>
      {cards.map((card, position) => <button key={card.scryfallId} type="button"
        aria-label={t('artQuiz.artwork', { count: position + 1 })} disabled={!ready || selected !== null}
        onClick={() => choose(position)} className={cx(
          'relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border-2 bg-void/50 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-neon focus-visible:ring-offset-4 focus-visible:ring-offset-void',
          selected === card.scryfallId ? (card.scryfallId === question.correctCard.scryfallId ? 'border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400' : 'border-red-400 bg-red-500/20 ring-2 ring-red-400') : 'border-muted/20',
          ready && selected === null && 'cursor-pointer hover:border-neon/60',
        )}>
        {loaded && <img src={card.artUrl} alt="" draggable={false}
          onLoad={() => setVisibleImages(value => value | (1 << position))}
          onError={fail}
          className={cx('h-full w-full object-contain', visibleImages !== 3 && 'invisible')} />}
      </button>)}
    </div>
    {!loaded && <p role="status" className="pointer-events-none absolute inset-x-0 top-1/2 text-center text-xs text-muted">{t('artQuiz.loadingArt')}</p>}
    <span className="sr-only" role="status">{selected ? t(selected === question.correctCard.scryfallId ? 'artQuiz.right' : 'artQuiz.wrong') : ''}</span>
  </section>;
}
