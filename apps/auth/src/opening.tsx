import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import sound from '../../desktop/src/assets/opening.wav?url'
import './opening.css'

export function Opening({ audible, finish }: { audible: boolean; finish: () => void }) {
  const [blocked,setBlocked] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const clip = audio.current
    let live = true
    let end = window.setTimeout(finish, 1150)
    const play = window.setTimeout(() => {
      if (audible && clip) void clip.play().catch(() => { if (live) {
        // Allow time to choose sound even when the first frame renders slowly.
        clearTimeout(end)
        setBlocked(true)
        end = window.setTimeout(finish, 3500)
      } })
    }, 160)
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') finish()
    }
    reduce.addEventListener('change',finish)
    window.addEventListener('keydown',escape)
    return () => {
      live = false
      clearTimeout(play)
      clearTimeout(end)
      reduce.removeEventListener('change',finish)
      window.removeEventListener('keydown',escape)
    }
  },[audible,finish])
  return <main className="opening" data-blocked={blocked} aria-label="Abertura do Recall">
    {audible && <audio ref={audio} preload="auto" src={sound}/>}
    <div className="iris" aria-hidden="true">
      <svg viewBox="-360 -360 720 720">
        {Array.from({length:54},(_,i) =>
          <ellipse key={i} rx={292+24*Math.sin(i/9)} ry={197+12*Math.cos(i/8)}
            transform={'rotate('+ (i*2.5-74) +')'} opacity={.12+.29*Math.pow(Math.cos(i/6),8)}/>)}
      </svg>
    </div>
    <div className="signature" aria-hidden="true">
      <div>{[34,69,100,60,29].map((height,i) =>
        <i key={height} style={{height:height+'%',animationDelay: (i*45)+'ms'}}/>)}</div>
      Recall
    </div>
    <button type="button" className="skip-opening" onClick={() => {
      if (blocked) void new Audio(sound).play().catch(() => {})
      finish()
    }}>{blocked ? <><Volume2 size={16}/>Entrar com som</> : 'Pular'}</button>
  </main>
}
