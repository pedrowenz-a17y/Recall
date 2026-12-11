import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'

type SignalProps = {
  level?: number
  paused?: boolean
  dial?: boolean
}

// A folded strip of filaments. Moving the pointer pulls the nearest section
// towards it. During capture, the live meter controls the width of the strip.
export function Signal({ level, paused = false, dial = false }: SignalProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef(level)
  useEffect(() => { input.current = level }, [level])
  useEffect(() => {
    const surface = canvas.current!
    const context = surface.getContext('2d')
    if (!context) return
    const region = surface.parentElement!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0, height = 0, frame = 0, last = 0, time = 0
    let mouseX = 0.5, mouseY = 0, influence = 0, inside = false, visible = true
    let amplitude = 0
    function draw(ctx: CanvasRenderingContext2D) {
      const mid = height / 2
      const scale = Math.min(width * 0.24, height * 0.43)
      const live = input.current !== undefined
      amplitude += ((input.current ?? 0) / 100 - amplitude) * 0.35
      influence += ((inside ? 1 : 0) - influence) * 0.1
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'
      const steps = Math.max(90, Math.ceil(width / 4))
      const strands = width < 540 ? 38 : 64
      const phase = time * 0.8
      const points = []
      for (let i = 0; i <= steps; i++) {
        const x = i / steps
        const u = x * 2 - 1
        const pull = influence * Math.exp(-80 * (x - mouseX) ** 2)
        const envelope = Math.sin(x * Math.PI) ** 0.7 * (dial ? Math.min(1, Math.abs(u) * 3.7) : 1)
        const intensity = live ? 0.12 + amplitude * 1.2 : 0.82 + 0.15 * Math.sin(phase - u * 6)
        const bend = Math.sin(u * 6.4 + phase) * 0.44 + Math.sin(u * 12.8 - phase) * 0.19
        const twist = 6.6 * u + 0.8 * Math.sin(phase * 0.7 + u * 4) + pull * 0.8
        points.push({
          x: x * width,
          y: mid + envelope * scale * (bend * intensity + mouseY * pull * 0.6),
          radius: scale * envelope * (intensity + pull * 0.25),
          a: Math.cos(twist), b: Math.sin(twist),
        })
      }
      for (let line = 0; line < strands; line++) {
        const t = line / (strands - 1)
        const arc = (t - 0.5) * 3.75 + 0.3 * Math.sin(phase * 1.3)
        const sin = Math.sin(arc), cos = Math.cos(arc)
        const hot = Math.abs(Math.cos(t * Math.PI * 2 + phase * 0.6)) ** 8
        ctx.strokeStyle = `rgba(255,${72 + 108 * t},${26 + 86 * t},${0.12 + hot * 0.18})`
        ctx.lineWidth = 0.85
        ctx.beginPath()
        for (const point of points) {
          const fold = 0.62 * (point.a * sin + point.b * cos) + (t - 0.5) * 0.32
          ctx.lineTo(point.x, point.y + point.radius * fold)
        }
        ctx.stroke()
      }
      // Light travels along individual strands in opposite directions.
      for (let i = 0; i < 140; i++) {
        const t = (i * 0.618034) % 1
        const pos = (i * 0.41421 + time * (0.045 + t * 0.05)) % 1
        const p = points[Math.floor((i % 2 ? pos : 1 - pos) * steps)]
        const angle = (t - 0.5) * 3.75 + 0.3 * Math.sin(phase * 1.3)
        const y = p.y + p.radius * (0.62 * (p.a * Math.sin(angle) + p.b * Math.cos(angle)) + (t - 0.5) * 0.62)
        ctx.fillStyle = i % 5 ? '#ff87387a' : '#ffdc9cee'
        ctx.fillRect(p.x, y, 1.6, 1.6)
      }
    }
    function animate(now: number) {
      if (now - last >= 32) {
        time += Math.min(60, now - last) / 1000
        last = now
        draw(context!)
      }
      frame = requestAnimationFrame(animate)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (!visible || document.hidden || !width || !height) return
      draw(context!)
      if (!paused && !reduced.matches) frame = requestAnimationFrame(animate)
    }
    const resize = new ResizeObserver(() => {
      width = surface.clientWidth
      height = surface.clientHeight
      const ratio = Math.min(2, devicePixelRatio)
      surface.width = Math.round(width * ratio)
      surface.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      sync()
    })
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    function move(event: PointerEvent) {
      const rect = surface.getBoundingClientRect()
      mouseX = (event.clientX - rect.left) / rect.width
      mouseY = (event.clientY - rect.top) / rect.height * 2 - 1
      inside = true
    }
    function leave() { inside = false }
    resize.observe(surface)
    observer.observe(surface)
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    region.addEventListener('pointermove', move)
    region.addEventListener('pointerleave', leave)
    region.addEventListener('pointerup', leave)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      observer.disconnect()
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      region.removeEventListener('pointermove', move)
      region.removeEventListener('pointerleave', leave)
      region.removeEventListener('pointerup', leave)
    }
  }, [paused, dial])
  return <canvas className="signal" ref={canvas} aria-hidden="true"/>
}

export function MotionControl({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  const label = paused ? 'Ativar animação' : 'Pausar animação'
  return <button className="motion-control secondary" aria-label={label} title={label} onClick={onToggle}>
    {paused ? <Play size={15}/> : <Pause size={15}/>}
  </button>
}

export function useSignalMotion() {
  const [paused, setPaused] = useState(() => {
    try { return localStorage.getItem('recall-pause-motion') === '1' }
    catch { return false }
  })
  function toggle() {
    setPaused(!paused)
    try { localStorage.setItem('recall-pause-motion', paused ? '0' : '1') }
    catch { /* Private windows can disable local preferences. */ }
  }
  return { paused, toggle }
}
