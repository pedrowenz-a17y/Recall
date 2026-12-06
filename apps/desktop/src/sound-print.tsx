export function SoundPrint() {
  return <div className="sound-print" aria-hidden="true">
    <div className="wave-bars">{[5,9,14,8,23,35,18,30,51,69,39,24,46,75,96,67,36,50,79,55,29,16,27,45,33,19,30,22,10,16,8,4].map((height, i) =>
      <i key={i} style={{ height: height + '%' }} />)}</div>
  </div>
}
