import { EVENT, slides } from './data'
import { formatClock } from './storage'
import type { Command, PartyState, Slide } from './types'

type SlideViewProps = {
  slide: Slide
  state: PartyState
  remainingMs: number
  remoteHref: string
  dispatch: (command: Command) => void
}

function Rules({ items }: { items: string[] }) {
  return (
    <ol className="rules">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ol>
  )
}

function TimerPanel({
  state,
  remainingMs,
  dispatch,
}: {
  state: PartyState
  remainingMs: number
  dispatch: (command: Command) => void
}) {
  const ended = remainingMs <= 0
  return (
    <div className={`timer-panel${ended ? ' is-ended' : ''}${state.running ? ' is-running' : ''}`}>
      <div className="timer-clock" aria-live="polite">
        {formatClock(remainingMs)}
      </div>
      <div className="timer-actions">
        <button type="button" className="btn btn-gold" onClick={() => dispatch({ type: 'timer-toggle' })}>
          {state.running ? 'Стоп' : 'Старт'}
        </button>
        <button type="button" className="btn" onClick={() => dispatch({ type: 'timer-reset' })}>
          Сброс
        </button>
        <label className="timer-set">
          Секунды
          <input
            type="number"
            min={5}
            max={600}
            value={state.durationSec}
            onChange={(event) => {
              const seconds = Number(event.target.value)
              if (Number.isFinite(seconds)) dispatch({ type: 'set-duration', seconds })
            }}
          />
        </label>
      </div>
    </div>
  )
}

export function SlideView({ slide, state, remainingMs, remoteHref, dispatch }: SlideViewProps) {
  switch (slide.kind) {
    case 'title':
      return (
        <section className="slide slide-title">
          <p className="year-mark">2026</p>
          <h1>{slide.title}</h1>
          <p className="lead">{slide.subtitle}</p>
          <p className="remote-hint">
            Пульт с телефона: <a href={remoteHref}>{remoteHref}</a>
          </p>
        </section>
      )
    case 'toc':
      return (
        <section className="slide">
          <h1>{slide.title}</h1>
          <ol className="toc">
            {slide.items.map((item, index) => (
              <li key={item}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                {item}
              </li>
            ))}
          </ol>
        </section>
      )
    case 'letters':
      return (
        <section className="slide">
          <h1>{slide.title}</h1>
          <Rules items={slide.rules} />
          <div className="letters">
            {slide.letters.map((letter) => {
              const pinned = state.pinnedLetters.includes(letter)
              return (
                <button
                  key={letter}
                  type="button"
                  className={`letter${pinned ? ' is-pinned' : ''}`}
                  aria-pressed={pinned}
                  onClick={() => dispatch({ type: 'pin-letter', letter })}
                >
                  {letter}
                </button>
              )
            })}
          </div>
          <button type="button" className="btn" onClick={() => dispatch({ type: 'reset-letters' })}>
            Сброс
          </button>
        </section>
      )
    case 'quiz': {
      const picked = state.quizAnswers[slide.id]
      const revealed = picked !== undefined || state.revealed.includes(slide.id)
      const questionNumber = slides.filter((item) => item.kind === 'quiz').findIndex((item) => item.id === slide.id) + 1
      const questionTotal = slides.filter((item) => item.kind === 'quiz').length
      return (
        <section className="slide">
          <p className="quiz-count">
            Вопрос {questionNumber} из {questionTotal}
          </p>
          <h1>{slide.title}</h1>
          <p className="question">{slide.question}</p>
          <div className="options">
            {slide.options.map((option, index) => {
              const isCorrect = index === slide.correct
              const isPicked = picked === index
              let tone = ''
              if (revealed && isCorrect) tone = ' is-correct'
              else if (revealed && isPicked && !isCorrect) tone = ' is-wrong'
              return (
                <button
                  key={option}
                  type="button"
                  className={`option${tone}`}
                  disabled={picked !== undefined}
                  onClick={() => dispatch({ type: 'quiz-pick', slideId: slide.id, option: index })}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  {option}
                </button>
              )
            })}
          </div>
          <div className="row-actions">
            <button type="button" className="btn" onClick={() => dispatch({ type: 'reveal' })}>
              Показать ответ
            </button>
            <button type="button" className="btn btn-gold" onClick={() => dispatch({ type: 'next' })}>
              Дальше
            </button>
          </div>
        </section>
      )
    }
    case 'brick': {
      const open = state.revealed.includes(slide.id)
      return (
        <section className="slide">
          <h1>{slide.title}</h1>
          <p className="lead">{slide.hint}</p>
          <p className="cipher">{slide.encrypted}</p>
          <p className={`answer${open ? ' is-open' : ''}`}>{open ? slide.answer : 'Ответ скрыт'}</p>
          <button type="button" className="btn btn-gold" onClick={() => dispatch({ type: 'reveal' })}>
            Показать ответ
          </button>
        </section>
      )
    }
    case 'cups':
      return (
        <section className="slide">
          <h1>{slide.title}</h1>
          <Rules items={slide.rules} />
          <TimerPanel state={state} remainingMs={remainingMs} dispatch={dispatch} />
        </section>
      )
    case 'santa': {
      const left = slide.words.length - state.usedWords.length
      return (
        <section className="slide">
          <p className="badge-18">{slide.badge}</p>
          <h1>{slide.title}</h1>
          <Rules items={slide.rules} />
          <p className="santa-word">{state.currentWord ?? 'Нажмите «Случайное слово»'}</p>
          <p className="muted">Осталось слов: {Math.max(0, left)}</p>
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-gold"
              disabled={left <= 0}
              onClick={() => dispatch({ type: 'random-word' })}
            >
              Случайное слово
            </button>
            <button type="button" className="btn" onClick={() => dispatch({ type: 'reset-words' })}>
              Вернуть слова
            </button>
          </div>
          <TimerPanel state={state} remainingMs={remainingMs} dispatch={dispatch} />
        </section>
      )
    }
    case 'pairs':
      return (
        <section className="slide slide-pairs">
          <h1>{slide.title}</h1>
          <Rules items={slide.rules} />
          <div className="pairs">
            {slide.pairs.map((pair) => {
              const open = state.flippedPairs.includes(pair.id)
              return (
                <button
                  key={pair.id}
                  type="button"
                  className={`pair${open ? ' is-open' : ''}`}
                  aria-pressed={open}
                  onClick={() => dispatch({ type: 'flip-pair', pairId: pair.id })}
                >
                  <span className="pair-inner">
                    <span className="pair-face pair-back">?</span>
                    <span className="pair-face pair-front">
                      {pair.image ? <img src={pair.image} alt="" /> : null}
                      <strong>{pair.left}</strong>
                      <em>{pair.right}</em>
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          <button type="button" className="btn" onClick={() => dispatch({ type: 'reset-pairs' })}>
            Закрыть все
          </button>
        </section>
      )
    case 'final': {
      const winner =
        state.scoreA === state.scoreB
          ? 'Ничья — нужен дополнительный конкурс или общая победа.'
          : state.scoreA > state.scoreB
            ? `Побеждает ${EVENT.teamA}.`
            : `Побеждает ${EVENT.teamB}.`
      return (
        <section className="slide slide-final">
          <h1>{slide.title}</h1>
          <p className="lead">{slide.subtitle}</p>
          <div className="final-scores">
            <div>
              <span>{EVENT.teamA}</span>
              <strong>{state.scoreA}</strong>
            </div>
            <div>
              <span>{EVENT.teamB}</span>
              <strong>{state.scoreB}</strong>
            </div>
          </div>
          <p className="winner">{winner}</p>
        </section>
      )
    }
    default: {
      const exhaustive: never = slide
      return exhaustive
    }
  }
}
