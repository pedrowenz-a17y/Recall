import { useSyncExternalStore } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import chime from './assets/opening.wav?url'

const modes = { all: 'Todas as animações', reduced: 'Reduzir movimento', medium: 'Movimentos médios', custom: 'Personalizado' }
type Mode = keyof typeof modes
const defaults = { mode: 'all' as Mode, intro: true, panels: true, sound: true }
const key = 'recall-motion'
function read() {
  const prefs = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}')
    if (Object.hasOwn(modes, saved.mode)) prefs.mode = saved.mode
    for (const field of ['intro','panels','sound'] as const) {
      if (typeof saved[field] === 'boolean') prefs[field] = saved[field]
    }
  } catch { /* Keep defaults when storage is unavailable. */ }
  return prefs
}
let prefs = read()
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function update(patch: Partial<typeof defaults>) {
  prefs = { ...prefs, ...patch }
  try { localStorage.setItem(key, JSON.stringify(prefs)) } catch { /* Apply for this window. */ }
  listeners.forEach(listener => listener())
}
export function useMotion() {
  const p = useSyncExternalStore(subscribe, () => prefs)
  return { mode: p.mode, intro: p.mode !== 'reduced' && (p.mode !== 'custom' || p.intro),
    panels: p.mode !== 'reduced' && (p.mode !== 'custom' || p.panels), sound: p.sound }
}
export function playChime() {
  const playback = isTauri() && navigator.userAgent.includes('Windows') ? invoke('play_chime') : new Audio(chime).play()
  void playback.catch(() => {}) // Browsers may require user activation.
}
export function MotionControls() {
  const p = useSyncExternalStore(subscribe, () => prefs)
  return <section className="motion-settings"><label>Movimento<select value={p.mode} onChange={e => update({mode:e.target.value as Mode})}>
    {(Object.entries(modes)).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {p.mode === 'custom' && ([['intro','Animação de abertura'],['panels','Transições da interface']] as const).map(([field,label]) =>
      <label key={field}><input type="checkbox" checked={p[field]} onChange={e => update({[field]:e.target.checked})}/>{label}</label>)}
    <label><input type="checkbox" checked={p.sound} onChange={e => update({sound:e.target.checked})}/>Som da abertura</label>
    <button className="button secondary small" type="button" onClick={playChime}>Ouvir som</button>
  </section>
}
