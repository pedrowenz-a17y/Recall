import './launch-intro.css'
import { useMotion, playChime } from './motion'
import { useEffect, useState } from 'react'

const motionAllowed = '(prefers-reduced-motion: no-preference)'

export function LaunchIntro() {
  const motion = useMotion()
  const [visible, setVisible] = useState(() => motion.intro && window.matchMedia(motionAllowed).matches)
  useEffect(() => {
    if (!visible) return
    const soundTimer = motion.sound ? window.setTimeout(playChime, 80) : undefined
    const preference = window.matchMedia(motionAllowed)
    const dismiss = () => setVisible(false)
    const events = ['pointerdown', 'keydown', 'focusin']
    events.forEach(event => window.addEventListener(event, dismiss, true))
    preference.addEventListener('change', dismiss)
    return () => {
      window.clearTimeout(soundTimer)
      events.forEach(event => window.removeEventListener(event, dismiss, true))
      preference.removeEventListener('change', dismiss)
    }
  }, [visible, motion.sound])

  if (!visible) return null
  return <div className="launch-intro" aria-hidden="true" onAnimationEnd={event => {
    if (event.target === event.currentTarget) setVisible(false)
  }}>
    <div className="launch-signature">
      <span className="launch-wave"><i /><i /><i /><i /><i /></span>
      <b>Recall <span>AI</span></b>
    </div>
  </div>
}
