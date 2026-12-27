/** Виды слайдов вечера. Новый вид нужно обработать в Slides.tsx. */
export type Slide =
  | TitleSlide
  | IntroSlide
  | LettersSlide
  | QuizSlide
  | BrickSlide
  | CupsSlide
  | SantaSlide
  | PairsSlide
  | FinalSlide

export type TitleSlide = {
  id: string
  kind: 'title'
  title: string
  subtitle: string
}

export type IntroSlide = {
  id: string
  kind: 'intro'
  title: string
  description: string
  /** Короткая метка над названием, например «18+». */
  badge?: string
}

export type LettersSlide = {
  id: string
  kind: 'letters'
  title: string
  rules: string[]
  letters: string[]
}

export type QuizSlide = {
  id: string
  kind: 'quiz'
  title: string
  question: string
  options: [string, string, string, string]
  /** Индекс правильного варианта, с нуля. */
  correct: number
}

export type BrickSlide = {
  id: string
  kind: 'brick'
  title: string
  hint: string
  encrypted: string
  answer: string
}

export type CupsSlide = {
  id: string
  kind: 'cups'
  title: string
  rules: string[]
  seconds: number
}

export type SantaSlide = {
  id: string
  kind: 'santa'
  title: string
  badge: string
  rules: string[]
  words: string[]
  seconds: number
}

export type PairCard = {
  id: string
  left: string
  right: string
  /** Путь к картинке, например /pairs/kirkorov.png. Пустая строка — текстовая заглушка. */
  image: string
}

export type PairsSlide = {
  id: string
  kind: 'pairs'
  title: string
  rules: string[]
  pairs: PairCard[]
}

export type FinalSlide = {
  id: string
  kind: 'final'
  title: string
  subtitle: string
}

export type TeamId = 'a' | 'b'

/** Команды пульта и экрана. */
export type Command =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'goto'; index: number }
  | { type: 'timer-toggle' }
  | { type: 'timer-reset' }
  | { type: 'set-duration'; seconds: number }
  | { type: 'reveal' }
  | { type: 'random-word' }
  | { type: 'reset-words' }
  | { type: 'score'; team: TeamId; delta: number }
  | { type: 'reset-scores' }
  | { type: 'pin-letter'; letter: string }
  | { type: 'reset-letters' }
  | { type: 'quiz-pick'; slideId: string; option: number }
  | { type: 'flip-pair'; pairId: string }
  | { type: 'reset-pairs' }

export type PartyState = {
  slide: number
  scoreA: number
  scoreB: number
  pinnedLetters: string[]
  quizAnswers: Record<string, number>
  revealed: string[]
  usedWords: string[]
  currentWord: string | null
  flippedPairs: string[]
  durationSec: number
  remainingMs: number
  running: boolean
  endsAt: number | null
}

export type WireMessage =
  | { kind: 'command'; id: string; command: Command }
  | { kind: 'state'; state: PartyState }
  | { kind: 'hello' }
