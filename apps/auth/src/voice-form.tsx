import { useLayoutEffect, useRef } from 'react'
import { useSignalMotion } from './signal'

const unitInterval = (value:number) => Math.min(1, Math.max(0,value))
const mix = (a:number,b:number,k:number) => a+(b-a)*k
const pulse = (d:number) => Math.exp(-d*d)

// Orthographic slices through a twisting sound wave. Lighting follows the
// orientation of each slice and the pointer, independently of the page scroll.
function sculpt(ctx:CanvasRenderingContext2D, w:number, h:number, t:number, x:number, y:number, reveal:number) {
  const count = Math.min(159, Math.max(51, Math.floor(w/12) | 1))
  const unit = w / (count - 1)
  const radius = Math.min(h * .445, w * .237)
  const cursor = .5 + x * .78 + .19*Math.sin(t*.9)*(1-Math.min(1,Math.abs(x)*2))
  ctx.clearRect(0,0,w,h)
  ctx.save()
  ctx.translate(0,h*.52)
  ctx.save()
  ctx.translate(cursor*w,0)
  ctx.scale(w*.27,radius*1.24)
  const glow=ctx.createRadialGradient(0,0,0,0,0,1)
  glow.addColorStop(0,'#ff672840')
  glow.addColorStop(.44,'#ff612115')
  glow.addColorStop(1,'#fc511100')
  ctx.fillStyle=glow
  ctx.fillRect(-1,-1,2,2)
  ctx.restore()

  // The centre opens from the inside out, leaving the quote in the DOM.
  const gap = reveal * (w <= 800 ? .36 : .31)
  for(let i=0;i<count;i++){
    const u=i/(count-1)
    const d=u-.5
    // Move each half outward, leaving the word mask inside the opening.
    const position = u + Math.sign(d) * gap
    if (position < -.06 || position > 1.06) continue
    const opacity = d === 0 ? unitInterval(1 - gap * count) : 1
    if (!opacity) continue
    const v=u*16.6-t*.67+reveal*3.8
    const tilt=v*.9 + .53*Math.cos(v*1.26+t) + y*.77 + x*.25*Math.cos(u*6.28)
    const crest = Math.sin(v-.82)*.19+Math.sin(2*v+1.4+t*.55)*.084
    const strength = .41+.59*pulse(d*3.9)
    const envelope = (.16+.6*Math.abs(Math.cos(tilt))**1.8 + .17*Math.cos(v*2.75+.3)) * strength
    const beat = .07+.72*(.5+.5*Math.cos(57*u+1))**2 * (.25+.75*Math.abs(Math.cos(14*u)))
    const lift = .14*pulse((u-.5-x)*12)*Math.min(1,Math.abs(x)*5)
    const length = Math.max(unit*.66, radius*(mix(.12+envelope*.85+lift,beat,reveal))*(.1+.9*opacity))
    const hot = Math.max(pulse((position-cursor)*10.4),.52*pulse((u-.2-.04*Math.sin(t))*16),reveal*pulse((Math.abs(d)-.04)*15))
    const light = .5+.5*Math.cos(tilt*1.1-.8)
    const angle = (.25*Math.cos(v+.8+t*.42) + .14*Math.sin(tilt*1.5) + x*.13)*(1-reveal)
    const top = -length
    const width=unit*(.58+.19*light)
    const edge=unit*(.18+.14*(1-light))
    const shift = (.33+.66*light)*unit
    ctx.save()
    ctx.globalAlpha=opacity
    ctx.translate(position*w, radius*(1-reveal)*(crest+ .07*Math.sin(tilt*2-t*.2)+ y*.18*pulse((position-cursor)*7)))
    ctx.rotate(angle)
    // Polished side, front and bevel are separate surfaces.
    const side=ctx.createLinearGradient(0,top,0,length)
    side.addColorStop(0,hot>.45?'#ffad70':'#e5e2de')
    side.addColorStop(.26,'#535154')
    side.addColorStop(.62,'#121216')
    side.addColorStop(1,hot>.6?'#ff7133':'#8c8b91')
    ctx.fillStyle=side
    ctx.beginPath()
    ctx.roundRect(-width/2,top-shift,width+edge,2*length+shift,width*.46)
    ctx.fill()
    const center = .43+.23*Math.cos(tilt+t*.6)+.035*Math.sin(7*position-t*.58+x*2)
    const metal=ctx.createLinearGradient(0,top,0,length)
    const copper=hot>.41
    metal.addColorStop(0,copper?'#fff1d8':'#f7f6f2')
    metal.addColorStop(.055,copper?'#ffab6d':'#b1b1b8')
    metal.addColorStop(center*.84,copper?'#943517':'#363840')
    metal.addColorStop(center,copper?'#fb6724':'#18191d')
    metal.addColorStop(center+.09,copper?'#ffb070':'#696b72')
    metal.addColorStop(center+.128,copper?'#ffd09b':'#bbbcc4')
    metal.addColorStop(.9,copper?'#b63d15':'#232329')
    metal.addColorStop(1,copper?'#ff9655':'#95969f')
    ctx.fillStyle=metal
    ctx.beginPath()
    ctx.roundRect(-width/2,top,width,2*length,width*.43)
    ctx.fill()
    ctx.save()
    ctx.clip()
    const sheen=ctx.createLinearGradient(-width/2,0,width/2,0)
    sheen.addColorStop(0,'#ffffff88')
    sheen.addColorStop(.22,'#ffffff15')
    sheen.addColorStop(.76,'#05040744')
    sheen.addColorStop(1,'#040303b0')
    ctx.fillStyle=sheen
    ctx.fillRect(-width/2,top,width,2*length)
    ctx.fillStyle='rgba(255,100,31,'+hot*.5+')'
    ctx.fillRect(-width/2,top,width,2*length)
    ctx.restore()
    ctx.strokeStyle=copper?'#ffcd9388':'#f8f7ff42'
    ctx.lineWidth=.6
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

export function VoiceForm({sample}:{sample:string}){
  const surface=useRef<HTMLCanvasElement>(null)
  const {mode,background,speed,depth,panels}=useSignalMotion()
  useLayoutEffect(()=>{
    const canvas=surface.current
    const ctx=canvas?.getContext('2d')
    if(!canvas||!background) return
    const stage=canvas.parentElement!
    if(!ctx || !ctx.roundRect || !('ResizeObserver' in window) || !('IntersectionObserver' in window)){
      stage.dataset.static='true'
      return
    }
    const track = canvas.closest<HTMLElement>('.cover-track')!
    const pinned = canvas.closest<HTMLElement>('.cover-frame')!
    function lost(){
      stage.dataset.static='true'
      track.removeAttribute('data-pin')
      cancelAnimationFrame(frame)
    }
    function restored(){delete stage.dataset.static;sync()}
    canvas.addEventListener('contextlost',lost)
    canvas.addEventListener('contextrestored',restored)
    const cover=canvas.closest('section')!
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    const active=()=>panels&&!reduced.matches&&mode!=='off'&&mode!=='reduce'
    const rate=speed==='fast'?1.35:speed==='soft'?.56:1
    let w=0,h=0,x=0,y=0,tx=0,ty=0,phase=0,frame=0,last=0
    let visible=false
    let previousReveal = -1
    function ribbonProgress(){
      const bounds = track.getBoundingClientRect()
      const scene = pinned.getBoundingClientRect()
      const distance = bounds.height - scene.height
      if (distance <= 0) return 0
      // Finish before the sticky boundary, including on a fast wheel or touch gesture.
      const progress = unitInterval((scene.top - bounds.top) / (distance * .82))
      return progress * progress * (3 - 2 * progress)
    }
    function tick(time:number){
      frame=0
      if(!visible||document.hidden||!active()||stage.dataset.static) return
      const dt=Math.min(60,time-last)
      const reveal = ribbonProgress()
      if(dt>=1000/30-1 || reveal !== previousReveal){
        const easing=1-Math.exp(-dt/165)
        x+=(tx-x)*easing
        y+=(ty-y)*easing
        if (reveal !== previousReveal){
          stage.style.setProperty('--reveal',String(reveal))
          previousReveal=reveal
        }
        phase+=dt*.00068*rate
        if(w&&h) sculpt(ctx!,w,h,phase,x,y,reveal)
        last=time
      }
      frame=requestAnimationFrame(tick)
    }
    function sync(){
      cancelAnimationFrame(frame)
      track.toggleAttribute('data-pin',active() && !stage.dataset.static)
      if(!visible||document.hidden||!w||!h) return
      if(!active()){
        stage.style.removeProperty('--reveal')
        previousReveal=-1
        x=y=tx=ty=0
        sculpt(ctx!,w,h,0,0,0,0)
        return
      }
      last=0
      frame=requestAnimationFrame(tick)
    }
    function move(e:PointerEvent){
      if(!depth||!active()||e.pointerType==='touch')return
      const bounds=cover.getBoundingClientRect()
      tx=(e.clientX-bounds.left)/bounds.width-.5
      ty=(e.clientY-bounds.top)/bounds.height-.5
    }
    function reset(){tx=ty=0}
    const resize=new ResizeObserver(()=>{
      pinned.style.setProperty('--frame-height',pinned.getBoundingClientRect().height+'px')
      w=canvas.clientWidth;h=canvas.clientHeight
      const ratio=Math.min(devicePixelRatio||1,2,2800/Math.max(1,w))
      canvas.width=Math.round(w*ratio)
      canvas.height=Math.round(h*ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)
      sync()
    })
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()})
    sync()
    resize.observe(pinned)
    resize.observe(canvas)
    observer.observe(canvas)
    cover.addEventListener('pointermove',move)
    cover.addEventListener('pointerleave',reset)
    document.addEventListener('visibilitychange',sync)
    reduced.addEventListener('change',sync)
    return ()=>{
      cancelAnimationFrame(frame)
      stage.style.removeProperty('--reveal')
      track.removeAttribute('data-pin')
      pinned.style.removeProperty('--frame-height')
      canvas.removeEventListener('contextlost',lost)
      canvas.removeEventListener('contextrestored',restored)
      resize.disconnect();observer.disconnect()
      cover.removeEventListener('pointermove',move)
      cover.removeEventListener('pointerleave',reset)
      document.removeEventListener('visibilitychange',sync)
      reduced.removeEventListener('change',sync)
    }
  },[mode,background,speed,depth,panels])
  return <div className="sound-stage" hidden={!background} aria-hidden="true">
    <canvas className="voice-form" ref={surface}/>
    <div className="wave-quote"><span>Transcrição de exemplo</span>“{sample}”</div>
  </div>
}
