import { useEffect, useState } from 'react'
import { EVENT, slideLabel, slides } from './data'
import { Snowfall } from './Snowfall'
import { formatClock, loadState, remainingNow, teamName } from './storage'
import { askForState, sendCommand, subscribe } from './sync'
import type { Command, PartyState } from './types'

export function Remote() {
  const [state, setState] = useState<PartyState>(() => loadState())
  const [now, setNow] = useState(() => Date.now())
  const [linked, setLinked] = useState(false)

  useEffect(() => {
    document.title = `Пульт · ${EVENT.title}`
    askForState()
    const stop = subscribe({
      onState: (next) => {
        setState(next)
        setLinked(true)
      },
    })
    const clock = window.setInterval(() => setNow(Date.now()), 250)
    const ping = window.setInterval(() => askForState(), 2000)
    return () => {
      stop()
      window.clearInterval(clock)
      window.clearInterval(ping)
    }
  }, [])

  const send = (command: Command) => {
    sendCommand(command)
  }

  const slide = slides[state.slide] ?? slides[0]
  const remainingMs = remainingNow(state, now)
  const brickAnswerOpen = slide.kind === 'brick' && state.revealed.includes(slide.id)

  return (
    <div className="remote">
      <Snowfall />
      <header className="remote-head">
        <p className="remote-kicker">Пульт ведущего</p>
        <h1>{EVENT.title}</h1>
        <p className={linked ? 'link-ok' : 'link-wait'}>
          {linked ? 'Экран на связи' : 'Откройте основной экран на телевизоре'}
        </p>
      </header>

      <section className="remote-now">
        <p>
          Слайд {state.slide + 1} / {slides.length}
        </p>
        <strong>{slideLabel(slide)}</strong>
        <div className={`remote-clock${remainingMs <= 0 ? ' is-ended' : ''}`}>{formatClock(remainingMs)}</div>
      </section>

      <div className="remote-nav">
        <button type="button" className="btn btn-xl" onClick={() => send({ type: 'prev' })}>
          Назад
        </button>
        <button type="button" className="btn btn-xl btn-gold" onClick={() => send({ type: 'next' })}>
          Вперёд
        </button>
      </div>

      <div className="remote-grid">
        <button type="button" className="btn btn-xl" onClick={() => send({ type: 'timer-toggle' })}>
          {state.running ? 'Стоп таймера' : 'Старт таймера'}
        </button>
        <button type="button" className="btn btn-xl" onClick={() => send({ type: 'timer-reset' })}>
          Сброс таймера
        </button>
        <button type="button" className="btn btn-xl" onClick={() => send({ type: 'reveal' })}>
          {brickAnswerOpen ? 'Скрыть ответ' : 'Показать ответ'}
        </button>
        <button type="button" className="btn btn-xl" onClick={() => send({ type: 'random-word' })}>
          Случайное слово
        </button>
      </div>

      <label className="timer-set remote-duration">
        Длительность, сек
        <input
          type="number"
          min={5}
          max={600}
          key={state.durationSec}
          defaultValue={state.durationSec}
          onBlur={(event) => {
            const seconds = Number(event.target.value)
            if (Number.isFinite(seconds)) send({ type: 'set-duration', seconds })
          }}
        />
      </label>

      <div className="remote-scores">
        <RemoteScore team="a" label={teamName(state, 'a')} value={state.scoreA} send={send} />
        <RemoteScore team="b" label={teamName(state, 'b')} value={state.scoreB} send={send} />
      </div>
    </div>
  )
}

function RemoteScore({
  team,
  label,
  value,
  send,
}: {
  team: 'a' | 'b'
  label: string
  value: number
  send: (command: Command) => void
}) {
  return (
    <div className={`score score-${team}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <button type="button" onClick={() => send({ type: 'score', team, delta: -1 })}>
        −
      </button>
      <button type="button" onClick={() => send({ type: 'score', team, delta: 1 })}>
        +
      </button>
    </div>
  )
}
