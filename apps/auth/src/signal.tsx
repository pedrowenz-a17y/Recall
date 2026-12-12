import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import sound from '../../desktop/src/assets/opening.wav?url'
import { AudioLines, Check } from 'lucide-react'

type SignalProps = {
  level?: number
  paused?: boolean
  dial?: boolean
  entry?: boolean
  preview?: boolean
}

// A folded strip of filaments. Moving the pointer pulls the nearest section
// towards it. During capture, the live meter controls the width of the strip.
export function Signal({ level, paused = false, dial = false, entry = false, preview = false }: SignalProps) {
  const p = useSignalMotion()
  paused=paused||p.mode==='off'||p.mode==='reduce'
  const palette = p.palette
  const style = level !== undefined ? 'ribbon' : entry ? p.entry : p.home
  const speed = p.speed === 'soft' ? .35 : p.speed === 'normal' ? 1 : 1.6
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef(level)
  useEffect(() => { input.current = level }, [level])
  useEffect(() => {
    const ink = palettes[palette].bright
    const rgb = [1,3,5].map(pos => parseInt(ink.slice(pos,pos+2),16))
    function tone(light:number, alpha:number) {
      const [r,g,b] = rgb.map(c => Math.round(c + (255-c)*light))
      return 'rgba('+[r,g,b,alpha].join(',')+')'
    }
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
      if (style === 'orbit') {
        const r = Math.min(width * .34, height * .36)
        const tilt = .62 + Math.sin(time * .53) * .22 + influence * mouseY * .55
        const cos = Math.cos(tilt), sin = Math.sin(tilt)
        const turn = time * .36 + influence * (mouseX - .5)
        const lines = width < 500 ? 58 : 92
        ctx.save()
        ctx.translate(width / 2, mid)
        ctx.rotate(-.42 + Math.sin(time*.41)*.16)
        for (let line = 0; line < lines; line++) {
          const v = line * Math.PI*2/lines
          ctx.beginPath()
          let px = 0, py = 0
          const head = (line * 137 + Math.floor(time * 28)) % 180
          for (let i=0; i<=180; i++) {
            const a = i*Math.PI/90
            const twist = v + a*3 + turn
            const roll = .35 + .12*Math.cos(3*a - turn*3)
            const size = .92 + roll*Math.cos(twist) + .08*Math.sin(5*a - turn*2)
            const z = roll*Math.sin(twist) + .27*Math.sin(2*a + turn*2)
            const x = r*size*Math.cos(a)
            const y = r*(cos*size*Math.sin(a) + sin*z)
            ctx.lineTo(x,y)
            if (head === i) { px=x; py=y }
          }
          const spark = (.5+.5*Math.sin(v*4+turn*4))**6
          ctx.strokeStyle = palette !== 'orange' ? tone(spark*.55,.17+spark*.52) : 'rgba(255,' + (90 + spark*92) + ',' + (25+spark*110) + ',' + (.17+spark*.52) + ')'
          ctx.lineWidth = .8
          ctx.stroke()
          ctx.fillStyle = palette === 'orange' ? '#ffd19b' : tone(.62,1)
          ctx.fillRect(px,py,1.7,1.7)
        }
        for (let i=1; i<=220; i++) {
          const a = i*2.4 + time*.04
          const radius = r*(.48+(i*.618%1)*1.22)
          ctx.fillStyle=palette !== 'orange' ? tone(.4,i%5 ? .38 : .7) : i%5 ? '#fe945260' : '#ffd69aaa'
          ctx.fillRect(radius*Math.cos(a),radius*Math.sin(a)*.87,1.4,1.4)
        }
        ctx.restore()
        return
      }
      if (style === 'spectrum') {
        const n = Math.floor(width / 7)
        ctx.save()
        ctx.lineCap = 'round'
        ctx.lineWidth = 3.4
        for (let i=1; i<n; i++) {
          const u = i/n
          const pulse = .12 + .55*Math.sin(u*10-time*1.4)**2 + .33*Math.sin(u*18+time)**2
          const pull = influence*Math.exp(-80*(u-mouseX)**2)
          const amp = scale*Math.sin(u*Math.PI)*(.84*pulse + .23*pull + .12*Math.sin(i*25+time*4))
          const x = width*u
          const y = mid+Math.sin(u*8+time)*scale*.14
          ctx.strokeStyle = palette !== 'orange' ? tone(pulse*.42,.32+.6*pulse) : 'rgba(255,'+(82+pulse*102)+',76,'+(.32+.6*pulse)+')'
          ctx.beginPath()
          ctx.moveTo(x,y-amp)
          ctx.lineTo(x,y+amp)
          ctx.stroke()
          ctx.fillStyle=palette === 'orange' ? '#ffbc84' : tone(.52,1)
          ctx.fillRect(x-1.5,y-amp-10,3,3)
        }
        ctx.restore()
        return
      }
      const steps = Math.max(90, Math.ceil(width / 4))
      const strands = width < 540 ? 38 : 64
      const phase = time * 0.8
      const points = []
      for (let i = 0; i <= steps; i++) {
        const x = i / steps
        const u = x * 2 - 1
        const pull = influence * Math.exp(-80 * (x - mouseX) ** 2)
        const envelope = Math.sin(x * Math.PI) ** 0.7 * (dial ? Math.min(1, Math.abs(u) * 3.7) : 1)
        const intensity = live ? amplitude * 1.2 : 0.82 + 0.15 * Math.sin(phase - u * 6)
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
        ctx.strokeStyle = palette !== 'orange' ? tone(t*.45,.12+hot*.18) : `rgba(255,${72 + 108 * t},${26 + 86 * t},${0.12 + hot * 0.18})`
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
        ctx.fillStyle = palette !== 'orange' ? tone(.4,i%5 ? .48 : .92) : i % 5 ? '#ff87387a' : '#ffdc9cee'
        ctx.fillRect(p.x, y, 1.6, 1.6)
      }
    }
    // Let the browser idle after the intro. A live input keeps the meter running.
    let until = 0
    function animate(now: number) {
      if (input.current === undefined && now >= until) { frame = 0; return }
      if (now - last >= (p.mode==='full'?16:32)) {
        time += speed * Math.min(60, now - last) / 1000
        last = now
        draw(context!)
      }
      frame = requestAnimationFrame(animate)
    }
    function sync() {
      cancelAnimationFrame(frame)
      frame = 0
      until = performance.now() + 5200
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
      until = performance.now() + 5200
      if (!frame && visible && !paused && !reduced.matches && !document.hidden) frame = requestAnimationFrame(animate)
    }
    function leave() {
      inside = false
      if (entry && region.closest('.sign-in')?.querySelector('form')) until = performance.now() + 250
    }
    function focus(event: FocusEvent) {
      if (entry && event.target instanceof HTMLInputElement) until = performance.now() + 250
    }
    document.addEventListener('focusin', focus)
    resize.observe(surface)
    observer.observe(surface)
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    region.addEventListener('pointermove', move)
    region.addEventListener('pointerleave', leave)
    region.addEventListener('pointerup', leave)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('focusin', focus)
      resize.disconnect()
      observer.disconnect()
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      region.removeEventListener('pointermove', move)
      region.removeEventListener('pointerleave', leave)
      region.removeEventListener('pointerup', leave)
    }
  }, [paused, dial, style, speed, palette,p.mode])
  return <canvas hidden={!p.background && level===undefined && !preview} className="signal" data-pattern={style} data-preview={preview} ref={canvas} aria-hidden="true"/>
}

type Pattern = 'orbit' | 'ribbon' | 'spectrum'
const palettes = {
  orange: {label:'Laranja', bright:'#ff9465', dark:'#ac400d'},
  mono: {label:'Preto e branco', bright:'#ffffff', dark:'#181818'},
  blue: {label:'Azul', bright:'#69baff', dark:'#005baa'},
  mint: {label:'Verde', bright:'#55e3ad', dark:'#006844'},
  purple: {label:'Violeta', bright:'#bd9aff', dark:'#6830b4'},
  pink: {label:'Rosa', bright:'#ff91bd', dark:'#a8185b'},
} as const
type Palette = keyof typeof palettes
type Motion = { mode:string; background:boolean; depth:boolean; palette: Palette; home: Pattern; entry: Pattern; speed: 'soft' | 'normal' | 'fast'; intro: boolean; panels: boolean; sound: boolean }
const defaults: Motion = { palette:'mono', mode:'balanced', background:true,depth:true, entry:'orbit', home:'ribbon', speed:'normal', intro:true, panels:true, sound:true }
const patterns = { orbit:'Órbita', ribbon:'Ondas', spectrum:'Espectro' }
const key = 'recall-visual-v2'
function loadMotion(): Motion {
  const p = {...defaults}
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (typeof stored.palette === 'string' && Object.hasOwn(palettes,stored.palette)) p.palette = stored.palette
    for (const field of ['entry','home'] as const) if (Object.hasOwn(patterns,stored[field])) p[field] = stored[field]
    if (['soft','normal','fast'].includes(stored.speed)) p.speed = stored.speed
    if(['full','balanced','reduce','off'].includes(stored.mode))p.mode=stored.mode
    for (const field of ['intro','panels','sound','background','depth'] as const) if (typeof stored[field] === 'boolean') p[field] = stored[field]
  } catch { /* Browser storage is optional. */ }
  return p
}
let motion = loadMotion()
function paint() {
  const root = document.documentElement
  root.dataset.motionMode=motion.mode
  root.dataset.palette = motion.palette
  root.style.setProperty('--bright',palettes[motion.palette].bright)
  root.style.setProperty('--deep',palettes[motion.palette].dark)
}
paint()
const listeners = new Set<() => void>()
function subscribe(callback: () => void) {
  listeners.add(callback)
  return () => { listeners.delete(callback) }
}
function update(patch: Partial<Motion>) {
  motion = {...motion,...patch}
  paint()
  try { localStorage.setItem(key, JSON.stringify(motion)) } catch { /* Keep in memory. */ }
  listeners.forEach(fn => fn())
}
export function useSignalMotion() { return useSyncExternalStore(subscribe, () => motion) }

function chime() {
  if (motion.sound) void new Audio(sound).play().catch(() => {})
}

export function MotionSettings({initial,close}:{initial:'home'|'entry';close:()=>void}) {
  const p = useSignalMotion()
  const [target,setTarget] = useState(initial)
  return <div className="visuals">
      <div className="switcher" role="group" aria-label="Tela">
        <button className="secondary" aria-pressed={target === 'entry'} onClick={() => setTarget('entry')}>Entrada</button>
        <button className="secondary" aria-pressed={target === 'home'} onClick={() => setTarget('home')}>Início</button>
      </div>
      <div className="visual-sample"><Signal entry={target === 'entry'} preview/>
        {target === 'home' && <AudioLines size={22}/>}
      </div>
      <div className="switcher" role="group" aria-label="Estilo">
        {(Object.keys(patterns) as Pattern[]).map(id => <button key={id} className="secondary" aria-pressed={p[target] === id}
          onClick={() => update({[target]:id})}>{patterns[id]}</button>)}
      </div>
      <div className="palette" role="group" aria-label="Paleta de cores">
        <div>Cor <small>{palettes[p.palette].label}</small></div>
        {(Object.keys(palettes) as Palette[]).map(id => {
          const item = palettes[id]
          return <button type="button" className="swatch" key={id} title={item.label} aria-label={item.label}
            aria-pressed={p.palette === id} onClick={() => update({palette:id})}>
            <i style={{background:item.bright}}>{p.palette === id && <Check size={16} strokeWidth={3}/>}</i>
          </button>
        })}
      </div>
      <label className="visual-speed">Movimento<select value={p.mode} onChange={e=>update({mode:e.target.value})}>
      <option value="full">Completo</option><option value="balanced">Equilibrado</option><option value="reduce">Reduzido</option><option value="off">Desativado</option></select></label>
      <label className="visual-speed">Velocidade<select value={p.speed} onChange={e => update({speed:e.target.value as Motion['speed']})}>
        <option value="soft">Suave</option><option value="normal">Normal</option><option value="fast">Rápida</option>
      </select></label>
      <p className="reduce-note">Seu dispositivo está com movimento reduzido.</p>
      {([['intro','Animação de abertura'],['background','Efeitos de fundo'],['depth','Profundidade da gravação'],['panels','Transições da interface'],['sound','Som da abertura']] as const).map(([field,label]) =>
        <label className="check" key={field}><input type="checkbox" checked={p[field]} onChange={() => {
          update({[field]:!p[field]})
          if (field === 'sound') chime()
        }}/>{label}</label>)}
      <div className="workspace-actions"><button className="text-button" onClick={() => update(defaults)}>Restaurar padrão</button>
      <button onClick={close}>Concluir</button></div>
  </div>
}
