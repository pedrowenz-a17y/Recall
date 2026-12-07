export function SoundPrint() {
  const rings = Array.from({ length: 42 }, (_, index) => {
    const position = index / 41
    const envelope = Math.sin(position * Math.PI) ** 0.65
    const height = 8 + envelope * (52 + 30 * Math.cos(position * Math.PI * 3))
    return <i key={index} style={{ left: (8 + 84 * position) + '%', height: height + '%' }} />
  })
  return <div className="sound-print" aria-hidden="true"><div className="wave-bars">{rings}</div></div>
}
