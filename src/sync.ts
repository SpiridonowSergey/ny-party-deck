import { CHANNEL_NAME, COMMAND_KEY, STATE_KEY } from './storage'
import type { Command, PartyState, WireMessage } from './types'

function openChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  return new BroadcastChannel(CHANNEL_NAME)
}

/** Пульт отправляет команду экрану: канал плюс localStorage для соседней вкладки. */
export function sendCommand(command: Command): void {
  const message: WireMessage = {
    kind: 'command',
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    command,
  }
  const channel = openChannel()
  channel?.postMessage(message)
  channel?.close()
  localStorage.setItem(COMMAND_KEY, JSON.stringify(message))
}

export function publishState(state: PartyState): void {
  const channel = openChannel()
  channel?.postMessage({ kind: 'state', state } satisfies WireMessage)
  channel?.close()
}

export function askForState(): void {
  const channel = openChannel()
  channel?.postMessage({ kind: 'hello' } satisfies WireMessage)
  channel?.close()
}

type Handlers = {
  onCommand?: (command: Command, id: string) => void
  onState?: (state: PartyState) => void
  onHello?: () => void
}

/** Подписка экрана или пульта на команды и снимки состояния. */
export function subscribe(handlers: Handlers): () => void {
  const channel = openChannel()
  const seen = new Set<string>()

  const accept = (message: WireMessage | null) => {
    if (!message) return
    if (message.kind === 'command') {
      if (seen.has(message.id)) return
      seen.add(message.id)
      handlers.onCommand?.(message.command, message.id)
      return
    }
    if (message.kind === 'state') {
      handlers.onState?.(message.state)
      return
    }
    if (message.kind === 'hello') handlers.onHello?.()
  }

  const onChannel = (event: MessageEvent<WireMessage>) => {
    accept(event.data)
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === COMMAND_KEY && event.newValue) {
      try {
        accept(JSON.parse(event.newValue) as WireMessage)
      } catch {
        /* битая команда пропускается */
      }
    }
    if (event.key === STATE_KEY && event.newValue && handlers.onState) {
      try {
        handlers.onState(JSON.parse(event.newValue) as PartyState)
      } catch {
        /* битое состояние пропускается */
      }
    }
  }

  channel?.addEventListener('message', onChannel)
  window.addEventListener('storage', onStorage)

  return () => {
    channel?.removeEventListener('message', onChannel)
    channel?.close()
    window.removeEventListener('storage', onStorage)
  }
}
