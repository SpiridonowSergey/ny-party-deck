import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { slides } from './data'
import { formatClock, teamName } from './storage'
import type { Command, PartyCard, PartyState, Slide } from './types'

type SlideViewProps = {
  slide: Slide
  state: PartyState
  remainingMs: number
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

function BombMark() {
  return (
    <svg className="luck-icon" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="30" cy="38" r="16" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <path d="M40 26c4-8 10-10 14-8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M52 14l4 3-5 2z" fill="currentColor" />
      <path d="M24 34h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

function GiftMark() {
  return (
    <svg className="luck-icon" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="12" y="28" width="40" height="24" rx="2" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <path d="M12 36h40M32 28v24" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <path
        d="M32 28c-8-10-16-8-16-2 0 5 8 6 16 2 8 4 16 3 16-2 0-6-8-8-16 2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function QuizPhoto({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <div className="quiz-photo-fallback">Положите картинку в public{src}</div>
  }
  return <img className="quiz-photo" src={src} alt="" onError={() => setFailed(true)} />
}

function QuizPhotoSlot({
  src,
  covered,
  onOpen,
}: {
  src: string
  covered: boolean
  onOpen: () => void
}) {
  return (
    <div className="quiz-photo-slot">
      <QuizPhoto src={src} />
      {covered ? (
        <button type="button" className="quiz-photo-cover" onClick={onOpen} aria-label="Открыть картинку">
          ?
        </button>
      ) : null}
    </div>
  )
}

function QuizSlideView({
  slide,
  state,
  dispatch,
}: {
  slide: Extract<Slide, { kind: 'quiz' }>
  state: PartyState
  dispatch: (command: Command) => void
}) {
  const [coverOpen, setCoverOpen] = useState(false)
  const picked = state.quizAnswers[slide.id]
  const revealed = picked !== undefined || state.revealed.includes(slide.id)
  const questionNumber = slides.filter((item) => item.kind === 'quiz').findIndex((item) => item.id === slide.id) + 1
  const questionTotal = slides.filter((item) => item.kind === 'quiz').length
  const coveredIndex = slide.covered ?? 1
  const pairOpen = coverOpen || revealed

  return (
    <section
      className={`slide${slide.image || slide.images ? ' slide-quiz-photo' : ''}${slide.quote ? ' slide-quiz-quote' : ''}`}
    >
      <p className="quiz-count">
        Вопрос {questionNumber} из {questionTotal}
      </p>
      <h1>{slide.title}</h1>
      {slide.quote ? <p className="quiz-quote">{slide.quote}</p> : null}
      {slide.images ? (
        <div className="quiz-photos">
          <QuizPhotoSlot
            src={slide.images[0]}
            covered={coveredIndex === 0 && !pairOpen}
            onOpen={() => setCoverOpen(true)}
          />
          <QuizPhotoSlot
            src={slide.images[1]}
            covered={coveredIndex === 1 && !pairOpen}
            onOpen={() => setCoverOpen(true)}
          />
        </div>
      ) : slide.image ? (
        <QuizPhoto key={slide.image} src={slide.image} />
      ) : null}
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

function PartyCardFront({ card }: { card: PartyCard }) {
  switch (card.kind) {
    case 'letter':
      return (
        <>
          <span className="luck-letter">{card.letter}</span>
          <span className="luck-caption">{card.caption}</span>
        </>
      )
    case 'bomb':
      return (
        <>
          {card.image ? <img src={card.image} alt="" /> : <BombMark />}
          <strong>Бомба</strong>
        </>
      )
    case 'gift':
      return (
        <>
          {card.image ? <img src={card.image} alt="" /> : <GiftMark />}
          <strong>Подарок</strong>
        </>
      )
    default: {
      const exhaustive: never = card
      return exhaustive
    }
  }
}

function cardLabel(card: PartyCard, open: boolean, number: number): string {
  if (!open) return `Карточка ${number}`
  switch (card.kind) {
    case 'letter':
      return `Карточка ${number}, буква ${card.letter}, ${card.caption}`
    case 'bomb':
      return `Карточка ${number}, бомба`
    case 'gift':
      return `Карточка ${number}, подарок`
    default: {
      const exhaustive: never = card
      return exhaustive
    }
  }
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

function TitleSlideView({
  slide,
  state,
  dispatch,
}: {
  slide: Extract<Slide, { kind: 'title' }>
  state: PartyState
  dispatch: (command: Command) => void
}) {
  const [editing, setEditing] = useState(false)
  const [nameA, setNameA] = useState(state.teamNameA)
  const [nameB, setNameB] = useState(state.teamNameB)
  const slideRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)

  const startEdit = () => {
    setNameA(state.teamNameA)
    setNameB(state.teamNameB)
    setEditing(true)
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    dispatch({ type: 'rename-teams', teamA: nameA, teamB: nameB })
    setEditing(false)
  }

  useLayoutEffect(() => {
    const placeActions = () => {
      const slideNode = slideRef.current
      const titleNode = titleRef.current
      const actionsNode = actionsRef.current
      const bar = document.querySelector('.progress')
      if (!slideNode || !titleNode || !actionsNode || !(bar instanceof HTMLElement)) return

      const titleBottom = titleNode.getBoundingClientRect().bottom
      const barTop = bar.getBoundingClientRect().top
      const slideTop = slideNode.getBoundingClientRect().top
      const gap = Math.max(12, (barTop - titleBottom - actionsNode.offsetHeight) / 2)
      actionsNode.style.top = `${titleBottom - slideTop + gap}px`
    }

    placeActions()
    window.addEventListener('resize', placeActions)
    const observer = new ResizeObserver(placeActions)
    if (actionsRef.current) observer.observe(actionsRef.current)
    if (titleRef.current) observer.observe(titleRef.current)
    return () => {
      window.removeEventListener('resize', placeActions)
      observer.disconnect()
    }
  }, [editing, slide.title])

  return (
    <section ref={slideRef} className="slide slide-title">
      <h1 ref={titleRef}>{slide.title}</h1>
      <div ref={actionsRef} className="title-actions">
        {editing ? (
          <form className="team-rename" onSubmit={save}>
            <label>
              Команда А
              <input
                value={nameA}
                maxLength={32}
                autoComplete="off"
                autoFocus
                onChange={(event) => setNameA(event.target.value)}
              />
            </label>
            <label>
              Команда Б
              <input
                value={nameB}
                maxLength={32}
                autoComplete="off"
                onChange={(event) => setNameB(event.target.value)}
              />
            </label>
            <div className="row-actions">
              <button type="submit" className="btn btn-gold">
                Сохранить
              </button>
              <button type="button" className="btn" onClick={() => setEditing(false)}>
                Отмена
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn btn-gold team-rename-open" onClick={startEdit}>
            Назвать команды
          </button>
        )}
      </div>
    </section>
  )
}

export function SlideView({ slide, state, remainingMs, dispatch }: SlideViewProps) {
  switch (slide.kind) {
    case 'title':
      return <TitleSlideView slide={slide} state={state} dispatch={dispatch} />
    case 'intro':
      return (
        <section className="slide slide-intro">
          {slide.badge ? <p className="badge-18">{slide.badge}</p> : <p className="intro-kicker">Конкурс</p>}
          <h1>{slide.title}</h1>
          {slide.rules && slide.rules.length > 0 ? <Rules items={slide.rules} /> : null}
          {slide.description ? <p className="lead">{slide.description}</p> : null}
          {slide.id === 'intro-quiz' ? (
            <button type="button" className="btn" onClick={() => dispatch({ type: 'reset-quiz' })}>
              Сбросить ответы
            </button>
          ) : null}
        </section>
      )
    case 'cards': {
      const byId = new Map(slide.cards.map((card) => [card.id, card]))
      const ordered = state.cardOrder
        .map((id) => byId.get(id))
        .filter((card): card is PartyCard => card !== undefined)
      const deck = ordered.length === slide.cards.length ? ordered : slide.cards
      return (
        <section className="slide slide-cards">
          <h1>{slide.title}</h1>
          <div className="luck-cards">
            {deck.map((card, index) => {
              const open = state.flippedCards.includes(card.id)
              const number = index + 1
              return (
                <button
                  key={card.id}
                  type="button"
                  className={`luck-card luck-${card.kind}${open ? ' is-open' : ''}`}
                  aria-pressed={open}
                  aria-label={cardLabel(card, open, number)}
                  onClick={() => dispatch({ type: 'flip-card', cardId: card.id })}
                >
                  <span className="luck-inner">
                    <span className="luck-face luck-back">{number}</span>
                    <span className="luck-face luck-front">
                      <PartyCardFront card={card} />
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          <button type="button" className="btn" onClick={() => dispatch({ type: 'reset-cards' })}>
            Сброс
          </button>
        </section>
      )
    }
    case 'quiz':
      return <QuizSlideView key={slide.id} slide={slide} state={state} dispatch={dispatch} />
    case 'brick': {
      const open = state.revealed.includes(slide.id)
      return (
        <section className="slide slide-brick">
          <h1>{slide.title}</h1>
          <p className="lead">{slide.hint}</p>
          <p className="cipher">{slide.encrypted}</p>
          <p className={`answer${open ? ' is-open' : ''}`}>{open ? slide.answer : 'Ответ скрыт'}</p>
          <button type="button" className="btn btn-gold" onClick={() => dispatch({ type: 'reveal' })}>
            {open ? 'Скрыть ответ' : 'Показать ответ'}
          </button>
        </section>
      )
    }
    case 'cups':
      return (
        <section className="slide slide-cups">
          <h1>{slide.title}</h1>
          <TimerPanel state={state} remainingMs={remainingMs} dispatch={dispatch} />
        </section>
      )
    case 'santa': {
      const left = slide.words.length - state.usedWords.length
      return (
        <section className="slide slide-santa">
          <p className="badge-18">{slide.badge}</p>
          <h1>{slide.title}</h1>
          <p className="santa-word">{state.currentWord ?? 'Нажмите «Случайное слово»'}</p>
          <p className="muted">Осталось слов: {Math.max(0, left)}</p>
          <p
            className={`santa-timer${remainingMs <= 0 ? ' is-ended' : ''}${state.running ? ' is-running' : ''}`}
            aria-live="polite"
          >
            {formatClock(remainingMs)}
          </p>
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
        </section>
      )
    }
    case 'pairs':
      return (
        <section className="slide slide-pairs">
          <h1>{slide.title}</h1>
          <div className="pairs">
            {slide.pairs.map((pair, index) => {
              const open = state.flippedPairs.includes(pair.id)
              const number = index + 1
              return (
                <button
                  key={pair.id}
                  type="button"
                  className={`pair${open ? ' is-open' : ''}`}
                  aria-pressed={open}
                  aria-label={open ? `Карточка ${number}` : `Карточка ${number}, закрыта`}
                  onClick={() => dispatch({ type: 'flip-pair', pairId: pair.id })}
                >
                  <span className="pair-inner">
                    <span className="pair-face pair-back">{number}</span>
                    <span className="pair-face pair-front">
                      {pair.image ? <img src={pair.image} alt="" /> : <span>{number}</span>}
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
            ? `Побеждает ${teamName(state, 'a')}.`
            : `Побеждает ${teamName(state, 'b')}.`
      return (
        <section className="slide slide-final">
          <h1>{slide.title}</h1>
          <p className="lead">{slide.subtitle}</p>
          <div className="final-scores">
            <div>
              <span>{teamName(state, 'a')}</span>
              <strong>{state.scoreA}</strong>
            </div>
            <div>
              <span>{teamName(state, 'b')}</span>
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
