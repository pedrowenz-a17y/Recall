import { useEffect, useState } from 'react'
import { useMotion } from './motion'
import sculpture from './assets/sound-sculpture.webp'
import ribbon from './assets/login-ribbon.webp'
import ribbonMotion from './assets/login-ribbon.mp4'

export function SoundPrint() {
  return <div className="sound-print" aria-hidden="true">
    <img src={sculpture} alt="" width="1200" height="800" draggable={false} />
  </div>
}

export function LoginSoundPrint() {
  const motion = useMotion()
  const [allowsMotion, setAllowsMotion] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [videoFailed, setVideoFailed] = useState(false)
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setAllowsMotion(!preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])
  const animate = allowsMotion && motion.panels && motion.mode !== 'medium' && !videoFailed
  return <div className="sound-print" aria-hidden="true">
    {animate ? <video src={ribbonMotion} poster={ribbon} autoPlay loop muted playsInline onError={() => setVideoFailed(true)} />
      : <img src={ribbon} alt="" width="860" height="920" draggable={false} />}
  </div>
}
