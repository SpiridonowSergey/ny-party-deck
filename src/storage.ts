import { EVENT, partyCards, slides } from './data'
import type { Command, PartyState, TeamId } from './types'

function partyCardIds(): string[] {
  return partyCards.map((card) => card.id)
}

function shuffleIds(ids: string[]): string[] {
  const next = [...ids]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    const current = next[index]
    next[index] = next[swap]
    next[swap] = current
  }
  return next
}

function normalizeCardOrder(value: unknown): string[] {
  const ids = partyCardIds()
  if (!Array.isArray(value)) return shuffleIds(ids)
  const unique = value.filter((item): item is string => typeof item === 'string')
  if (unique.length !== ids.length) return shuffleIds(ids)
  if (new Set(unique).size !== ids.length) return shuffleIds(ids)
  if (ids.some((id) => !unique.includes(id))) return shuffleIds(ids)
  return unique
}

export const STATE_KEY = 'ny2026-party-state'
export const COMMAND_KEY = 'ny2026-party-command'
export const CHANNEL_NAME = 'ny2026-party'

export function createInitialState(): PartyState {
  return {
    slide: 0,
    scoreA: 0,
    scoreB: 0,
    teamNameA: EVENT.teamA,
    teamNameB: EVENT.teamB,
    cardOrder: shuffleIds(partyCardIds()),
    flippedCards: [],
    quizAnswers: {},
    revealed: [],
    usedWords: [],
    currentWord: null,
    flippedPairs: [],
    durationSec: EVENT.defaultSeconds,
    remainingMs: EVENT.defaultSeconds * 1000,
    running: false,
    endsAt: null,
  }
}

function clampSlide(index: number): number {
  if (!Number.isFinite(index)) return 0
  return Math.min(slides.length - 1, Math.max(0, Math.round(index)))
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.round(value))
}

function clampDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return EVENT.defaultSeconds
  return Math.min(600, Math.max(5, Math.round(seconds)))
}

function clampTeamName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim().replace(/\s+/g, ' ')
  if (!trimmed) return fallback
  return trimmed.slice(0, 32)
}

export function teamName(state: PartyState, team: TeamId): string {
  return team === 'a' ? state.teamNameA : state.teamNameB
}

/** Достаёт сохранённое состояние и чинит битые поля. */
export function loadState(): PartyState {
  const fallback = createInitialState()
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PartyState>
    const durationSec = clampDuration(parsed.durationSec ?? fallback.durationSec)
    const running = Boolean(parsed.running) && typeof parsed.endsAt === 'number'
    const endsAt = running ? parsed.endsAt ?? null : null
    const remainingMs = running && endsAt !== null
      ? Math.max(0, endsAt - Date.now())
      : Math.max(0, parsed.remainingMs ?? durationSec * 1000)

    return {
      slide: clampSlide(parsed.slide ?? 0),
      scoreA: clampScore(parsed.scoreA ?? 0),
      scoreB: clampScore(parsed.scoreB ?? 0),
      teamNameA: clampTeamName(parsed.teamNameA, EVENT.teamA),
      teamNameB: clampTeamName(parsed.teamNameB, EVENT.teamB),
      cardOrder: normalizeCardOrder(parsed.cardOrder),
      flippedCards: Array.isArray(parsed.flippedCards)
        ? parsed.flippedCards.filter((id): id is string => typeof id === 'string' && partyCardIds().includes(id))
        : [],
      quizAnswers: parsed.quizAnswers && typeof parsed.quizAnswers === 'object' ? parsed.quizAnswers : {},
      revealed: Array.isArray(parsed.revealed) ? parsed.revealed : [],
      usedWords: Array.isArray(parsed.usedWords) ? parsed.usedWords : [],
      currentWord: typeof parsed.currentWord === 'string' ? parsed.currentWord : null,
      flippedPairs: Array.isArray(parsed.flippedPairs) ? parsed.flippedPairs : [],
      durationSec,
      remainingMs: remainingMs === 0 && running ? 0 : remainingMs,
      running: running && remainingMs > 0,
      endsAt: running && remainingMs > 0 ? endsAt : null,
    }
  } catch {
    return fallback
  }
}

export function saveState(state: PartyState): void {
  localStorage.setItem(STATE_KEY, JSON.stringify(state))
}

function currentSlide(state: PartyState) {
  return slides[clampSlide(state.slide)]
}

function quizSlideIds(): string[] {
  return slides.filter((slide) => slide.kind === 'quiz').map((slide) => slide.id)
}

function stopTimer(state: PartyState): PartyState {
  return {
    ...state,
    running: false,
    endsAt: null,
    remainingMs: state.durationSec * 1000,
  }
}

function startTimer(state: PartyState, seconds: number, now: number): PartyState {
  const durationSec = clampDuration(seconds)
  const remainingMs = durationSec * 1000
  return {
    ...state,
    durationSec,
    remainingMs,
    running: true,
    endsAt: now + remainingMs,
  }
}

function changeSlide(state: PartyState, index: number): PartyState {
  const current = currentSlide(state)
  const next = { ...state, slide: clampSlide(index) }
  if (current?.kind === 'santa') return stopTimer(next)
  return next
}

function toggleInList(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

/** Применяет команду ведущего или пульта к состоянию вечера. */
export function applyCommand(state: PartyState, command: Command, now = Date.now()): PartyState {
  switch (command.type) {
    case 'next':
      return changeSlide(state, state.slide + 1)
    case 'prev':
      return changeSlide(state, state.slide - 1)
    case 'goto':
      return changeSlide(state, command.index)
    case 'timer-toggle': {
      if (state.running && state.endsAt !== null) {
        return {
          ...state,
          running: false,
          endsAt: null,
          remainingMs: Math.max(0, state.endsAt - now),
        }
      }
      const remainingMs = state.remainingMs > 0 ? state.remainingMs : state.durationSec * 1000
      return {
        ...state,
        running: true,
        remainingMs,
        endsAt: now + remainingMs,
      }
    }
    case 'timer-reset':
      return {
        ...state,
        running: false,
        endsAt: null,
        remainingMs: state.durationSec * 1000,
      }
    case 'set-duration': {
      const durationSec = clampDuration(command.seconds)
      return {
        ...state,
        durationSec,
        running: false,
        endsAt: null,
        remainingMs: durationSec * 1000,
      }
    }
    case 'reveal': {
      const slide = currentSlide(state)
      if (!slide || (slide.kind !== 'brick' && slide.kind !== 'quiz')) return state
      if (slide.kind === 'brick') {
        return { ...state, revealed: toggleInList(state.revealed, slide.id) }
      }
      if (state.revealed.includes(slide.id)) return state
      return { ...state, revealed: [...state.revealed, slide.id] }
    }
    case 'random-word': {
      const slide = slides.find((item) => item.kind === 'santa')
      if (!slide || slide.kind !== 'santa') return state
      const unused = slide.words.filter((word) => !state.usedWords.includes(word))
      if (unused.length === 0) return { ...state, currentWord: null }
      const word = unused[Math.floor(Math.random() * unused.length)]
      return startTimer(
        {
          ...state,
          currentWord: word,
          usedWords: [...state.usedWords, word],
        },
        slide.seconds,
        now,
      )
    }
    case 'reset-words':
      return stopTimer({ ...state, usedWords: [], currentWord: null })
    case 'score': {
      if (command.team === 'a') {
        return { ...state, scoreA: clampScore(state.scoreA + command.delta) }
      }
      return { ...state, scoreB: clampScore(state.scoreB + command.delta) }
    }
    case 'reset-scores':
      return { ...state, scoreA: 0, scoreB: 0 }
    case 'flip-card': {
      if (!state.cardOrder.includes(command.cardId)) return state
      return { ...state, flippedCards: toggleInList(state.flippedCards, command.cardId) }
    }
    case 'reset-cards':
      return { ...state, cardOrder: shuffleIds(partyCardIds()), flippedCards: [] }
    case 'quiz-pick': {
      if (state.quizAnswers[command.slideId] !== undefined) return state
      return {
        ...state,
        quizAnswers: { ...state.quizAnswers, [command.slideId]: command.option },
      }
    }
    case 'reset-quiz': {
      const quizIds = new Set(quizSlideIds())
      return {
        ...state,
        quizAnswers: {},
        revealed: state.revealed.filter((id) => !quizIds.has(id)),
      }
    }
    case 'flip-pair':
      return { ...state, flippedPairs: toggleInList(state.flippedPairs, command.pairId) }
    case 'reset-pairs':
      return { ...state, flippedPairs: [] }
    case 'rename-teams':
      return {
        ...state,
        teamNameA: clampTeamName(command.teamA, EVENT.teamA),
        teamNameB: clampTeamName(command.teamB, EVENT.teamB),
      }
    default: {
      const exhaustive: never = command
      return exhaustive
    }
  }
}

/** Оставшееся время с учётом запущенного отсчёта. */
export function remainingNow(state: PartyState, now = Date.now()): number {
  if (state.running && state.endsAt !== null) {
    return Math.min(state.durationSec * 1000, Math.max(0, state.endsAt - now))
  }
  return Math.max(0, state.remainingMs)
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}
