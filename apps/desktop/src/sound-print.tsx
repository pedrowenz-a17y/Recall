import { useEffect, useState } from 'react'
import { useMotion } from './motion'
import sculpture from './assets/sound-sculpture.webp'
import sculptureMotion from './assets/sound-sculpture-motion.mp4'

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
  if (!allowsMotion || !motion.panels || motion.mode === 'medium' || videoFailed) return <SoundPrint />
  return <div className="sound-print" aria-hidden="true">
    <video src={sculptureMotion} poster={sculpture} autoPlay loop muted playsInline onError={() => setVideoFailed(true)} />
  </div>
}
