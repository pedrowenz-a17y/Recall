import { useEffect, useRef } from 'react'
import { useSignalMotion } from './signal'

const profile = [
  .12, .22, .16, .37, .49, .31, .66, .83, .59, 1, .71, .48,
  .65, .38, .57, .76, .42, .31, .49, .27, .34, .19, .24, .1,
]
const sides = [
  { corners: [0, 1, 2, 3], shade: ['#efeff7', '#77798d'] },
  { corners: [4, 7, 6, 5], shade: ['#aeb4c8', '#414458'] },
  { corners: [0, 4, 5, 1], shade: ['#fff', '#7d8196'] },
  { corners: [3, 2, 6, 7], shade: ['#7a7e98', '#232635'] },
  { corners: [0, 3, 7, 4], shade: ['#ebe9f9', '#62677e'] },
  { corners: [1, 5, 6, 2], shade: ['#a8afcb', '#2a2d42'] },
]

export function VoiceForm() {
  const surface = useRef<HTMLCanvasElement>(null)
  const { mode, background, speed, depth, panels } = useSignalMotion()

  useEffect(() => {
    const canvas = surface.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !background) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const active = () => panels && !reduced.matches && mode !== 'off' && mode !== 'reduce'
    const rate = speed === 'fast' ? 1.4 : speed === 'soft' ? .6 : 1
    let angle = 0
    let tilt = 0
    let targetAngle = 0
    let targetTilt = 0
    let phase = 0
    let until = 0
    let frame = 0
    let width = 0
    let height = 0
    let visible = false

    const draw = () => {
      if (!width || !height) return
      ctx.clearRect(0, 0, width, height)
      const size = Math.min(width / 25, height / 24)
      const yaw = -.56 + angle
      const pitch = .24 + tilt
      const roll = -.29
      const project = (x: number, y: number, z: number) => {
        const horizontal = x * Math.cos(yaw) + z * Math.sin(yaw)
        const depth = z * Math.cos(yaw) - x * Math.sin(yaw)
        const vertical = y * Math.cos(pitch) - depth * Math.sin(pitch)
        const distance = depth * Math.cos(pitch) + y * Math.sin(pitch)
        const perspective = size * 34 / (34 - distance)
        return {
          x: width * .5 + perspective * (horizontal * Math.cos(roll) - vertical * Math.sin(roll)),
          y: height * .505 + perspective * (horizontal * Math.sin(roll) + vertical * Math.cos(roll)),
          distance,
        }
      }
      const faces = profile.flatMap((peak, index) => {
        const x = (index - (profile.length - 1) / 2) * .82
        const halfHeight = (1 + peak * 6.3) * (1 + .11 * Math.sin(phase + index * .41))
        const lower = halfHeight * (.64 + .14 * Math.sin(index * .92))
        const thickness = .83 + peak * 1.4
        const near = .55 + Math.sin(index * .38)
        const left = x - .26
        const right = x + .26
        const back = near - thickness
        const points = [
          project(left, -halfHeight, near), project(right, -halfHeight, near),
          project(right, lower, near), project(left, lower, near),
          project(left, -halfHeight, back), project(right, -halfHeight, back),
          project(right, lower, back), project(left, lower, back),
        ]
        return sides.flatMap(({ corners, shade }, face) => {
          const polygon = corners.map(corner => points[corner])
          const [a, b, c] = polygon
          if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0) return []
          return [{
            polygon,
            shade,
            face,
            distance: polygon.reduce((sum, point) => sum + point.distance, 0) / polygon.length,
          }]
        })
      })
      faces.sort((a, b) => a.distance - b.distance)
      for (const { polygon, shade, face } of faces) {
        const [a, b, c, d] = polygon
        const finish = ctx.createLinearGradient(a.x, a.y, c.x, c.y)
        finish.addColorStop(0, shade[0])
        finish.addColorStop(.54, shade[1])
        finish.addColorStop(.68, shade[1])
        finish.addColorStop(1, shade[0])
        ctx.fillStyle = finish
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        for (const point of [b, c, d]) ctx.lineTo(point.x, point.y)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = face === 0 ? '#f1efff60' : '#e5e9ff35'
        ctx.lineWidth = .65
        ctx.stroke()
      }
    }

    function tick(time: number) {
      frame = 0
      if (!visible || document.hidden || !active()) return
      angle += (targetAngle - angle) * .11
      tilt += (targetTilt - tilt) * .11
      const fade = Math.min(1, Math.max(0, (until - time) / 500))
      phase += .025 * rate * fade
      draw()
      if (time < until) frame = requestAnimationFrame(tick)
    }

    const wake = (duration: number) => {
      if (!visible || document.hidden || !active()) return
      until = performance.now() + duration
      if (!frame) frame = requestAnimationFrame(tick)
    }
    const move = (event: PointerEvent) => {
      if (!active() || !depth || event.pointerType === 'touch') return
      const bounds = canvas.getBoundingClientRect()
      targetAngle = ((event.clientX - bounds.left) / width - .5) * .72
      targetTilt = ((event.clientY - bounds.top) / height - .5) * .6
      wake(1300)
    }
    const reset = () => {
      targetAngle = 0
      targetTilt = 0
      wake(820)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      frame = 0
      if (!active()) {
        angle = 0
        tilt = 0
        phase = 0
      }
      draw()
      wake(2600)
    }
    const resize = new ResizeObserver(() => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      const density = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * density)
      canvas.height = Math.round(height * density)
      ctx.setTransform(density, 0, 0, density, 0, 0)
      draw()
    })
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) sync()
    })
    resize.observe(canvas)
    observer.observe(canvas)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', reset)
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      observer.disconnect()
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', reset)
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', sync)
    }
  }, [mode, background, speed, depth, panels])

  return <canvas className="voice-form" ref={surface} hidden={!background} aria-hidden="true"/>
}
