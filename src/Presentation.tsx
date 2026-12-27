import { useCallback, useEffect, useRef, useState } from 'react'
import { playEndChime, unlockAudio } from './audio'
import { EVENT, slideLabel, slides } from './data'
import { SlideView } from './Slides'
import { Snowfall } from './Snowfall'
import { applyCommand, formatClock, loadState, remainingNow, saveState } from './storage'
import { publishState, subscribe } from './sync'
import type { Command, PartyState } from './types'

function remoteHref(): string {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = ''
  url.pathname = url.pathname.replace(/\/remote(?:\.html)?\/?$/, '/')
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  url.searchParams.set('remote', '1')
  return url.toString()
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}

function isControlTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('button, a, input, textarea, select, label'))
}

export function Presentation() {
  const [state, setState] = useState<PartyState>(() => loadState())
  const [now, setNow] = useState(() => Date.now())
  const [fullscreen, setFullscreen] = useState(false)
  const stateRef = useRef(state)
  const chimedRef = useRef(false)
  const touchRef = useRef<{ x: number; y: number } | null>(null)
  const swipedRef = useRef(false)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const commit = useCallback((next: PartyState) => {
    stateRef.current = next
    setState(next)
    saveState(next)
    publishState(next)
  }, [])

  const dispatch = useCallback(
    (command: Command) => {
      void unlockAudio()
      commit(applyCommand(stateRef.current, command))
    },
    [commit],
  )

  useEffect(() => {
    document.title = EVENT.title
    publishState(stateRef.current)
    return subscribe({
      onCommand: (command) => {
        commit(applyCommand(stateRef.current, command))
      },
      onHello: () => publishState(stateRef.current),
    })
  }, [commit])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(timer)
  }, [])

  const remainingMs = remainingNow(state, now)

  useEffect(() => {
    if (state.running && remainingMs <= 0) {
      commit({ ...stateRef.current, running: false, endsAt: null, remainingMs: 0 })
      if (!chimedRef.current) {
        chimedRef.current = true
        void playEndChime()
      }
      return
    }
    if (remainingMs > 0) chimedRef.current = false
  }, [commit, remainingMs, state.running])

  useEffect(() => {
    const slide = slides[state.slide]
    if (!slide || (slide.kind !== 'cups' && slide.kind !== 'santa')) return
    if (stateRef.current.running) return
    if (stateRef.current.durationSec === slide.seconds && stateRef.current.remainingMs === slide.seconds * 1000) return
    commit(applyCommand(stateRef.current, { type: 'set-duration', seconds: slide.seconds }))
  }, [commit, state.slide])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      if (event.key === ' ' && event.target instanceof HTMLElement && event.target.closest('button')) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault()
        dispatch({ type: 'next' })
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        dispatch({ type: 'prev' })
      }
    }
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement))
    window.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFullscreen)
    }
  }, [dispatch])

  const slide = slides[state.slide] ?? slides[0]
  const progress = ((state.slide + 1) / slides.length) * 100
  const showMiniTimer = slide.kind !== 'cups' && slide.kind !== 'santa' && (state.running || remainingMs === 0)

  const goByHalf = (clientX: number) => {
    if (clientX < window.innerWidth / 2) dispatch({ type: 'prev' })
    else dispatch({ type: 'next' })
  }

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      /* браузер может отказать без жеста или в iframe */
    }
  }

  return (
    <div
      className="stage"
      onClick={(event) => {
        if (swipedRef.current) {
          swipedRef.current = false
          return
        }
        if (isControlTarget(event.target)) return
        goByHalf(event.clientX)
      }}
      onTouchStart={(event) => {
        const touch = event.changedTouches[0]
        touchRef.current = { x: touch.clientX, y: touch.clientY }
      }}
      onTouchEnd={(event) => {
        const start = touchRef.current
        const touch = event.changedTouches[0]
        touchRef.current = null
        if (!start || isControlTarget(event.target)) return
        const dx = touch.clientX - start.x
        const dy = touch.clientY - start.y
        if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return
        swipedRef.current = true
        dispatch({ type: dx < 0 ? 'next' : 'prev' })
      }}
    >
      <Snowfall />

      <header className="topbar">
        <button type="button" className="btn" onClick={() => void toggleFullscreen()}>
          {fullscreen ? 'Свернуть' : 'Fullscreen'}
        </button>
        {showMiniTimer ? (
          <div className={`mini-timer${remainingMs <= 0 ? ' is-ended' : ''}`}>{formatClock(remainingMs)}</div>
        ) : (
          <span />
        )}
        <div className="scores" aria-label="Счёт команд">
          <ScoreChip team="a" label={EVENT.teamA} value={state.scoreA} dispatch={dispatch} />
          <ScoreChip team="b" label={EVENT.teamB} value={state.scoreB} dispatch={dispatch} />
        </div>
      </header>

      <main className="slide-frame">
        <SlideView
          slide={slide}
          state={state}
          remainingMs={remainingMs}
          remoteHref={remoteHref()}
          dispatch={dispatch}
        />
      </main>

      <footer className="bottombar">
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </div>
        <p className="slide-index">
          Слайд {state.slide + 1} / {slides.length}
          <span>{slideLabel(slide)}</span>
        </p>
      </footer>
    </div>
  )
}

function ScoreChip({
  team,
  label,
  value,
  dispatch,
}: {
  team: 'a' | 'b'
  label: string
  value: number
  dispatch: (command: Command) => void
}) {
  return (
    <div className={`score score-${team}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <button type="button" aria-label={`${label}: минус один`} onClick={() => dispatch({ type: 'score', team, delta: -1 })}>
        −
      </button>
      <button type="button" aria-label={`${label}: плюс один`} onClick={() => dispatch({ type: 'score', team, delta: 1 })}>
        +
      </button>
    </div>
  )
}
