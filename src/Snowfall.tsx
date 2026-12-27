import { useEffect, useRef } from 'react'

type Flake = {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
}

/** Лёгкий снег на canvas. Не перехватывает клики. */
export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let flakes: Flake[] = []
    let frame = 0
    let width = 0
    let height = 0

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * ratio)
      canvas.height = Math.floor(height * ratio)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      const count = reduceMotion ? 18 : Math.round(Math.min(90, width / 18))
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.8 + Math.random() * 2.2,
        speed: 0.25 + Math.random() * 0.7,
        drift: 0.2 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      }))
    }

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height)
      context.fillStyle = 'rgba(244, 247, 255, 0.78)'
      for (const flake of flakes) {
        if (!reduceMotion) {
          flake.y += flake.speed
          flake.x += Math.sin(time / 900 + flake.phase) * flake.drift
          if (flake.y > height + 4) {
            flake.y = -4
            flake.x = Math.random() * width
          }
          if (flake.x > width + 4) flake.x = -4
          if (flake.x < -4) flake.x = width + 4
        }
        context.beginPath()
        context.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2)
        context.fill()
      }
      frame = window.requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    frame = window.requestAnimationFrame(draw)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} className="snow" aria-hidden="true" />
}
