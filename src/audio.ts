let context: AudioContext | null = null

function getContext(): AudioContext | null {
  const Ctor = window.AudioContext || window.webkitAudioContext
  if (!Ctor) return null
  if (!context) context = new Ctor()
  return context
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext
  }
}

/** Браузер пускает звук только после жеста. Вызывать по нажатию «Старт». */
export async function unlockAudio(): Promise<void> {
  const audio = getContext()
  if (!audio) return
  if (audio.state === 'suspended') await audio.resume()
}

function tone(audio: AudioContext, frequency: number, start: number, duration: number, gainValue: number) {
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.type = 'triangle'
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain)
  gain.connect(audio.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

/** Сигнал окончания таймера: три коротких удара и длинный финальный. */
export async function playEndChime(): Promise<void> {
  const audio = getContext()
  if (!audio) return
  if (audio.state === 'suspended') {
    try {
      await audio.resume()
    } catch {
      return
    }
  }
  const start = audio.currentTime + 0.02
  tone(audio, 784, start, 0.16, 0.18)
  tone(audio, 784, start + 0.22, 0.16, 0.18)
  tone(audio, 784, start + 0.44, 0.16, 0.18)
  tone(audio, 523, start + 0.7, 0.55, 0.22)
}
