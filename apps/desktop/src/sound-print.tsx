import sculpture from './assets/sound-sculpture.webp'

export function SoundPrint() {
  return <div className="sound-print" aria-hidden="true">
    <img src={sculpture} alt="" width="1200" height="800" draggable={false} />
  </div>
}
