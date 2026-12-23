// Downsampling a 48 kHz recording directly would turn a 13 kHz tone into
// 3 kHz, right in the speech band. Remove these frequencies before decimating.
// Eighth-order Butterworth, 6.8 kHz cutoff, four second-order sections.
export function speechFilter(sampleRate:number) {
  if (sampleRate <= 16000) return (pcm:Float32Array)=>pcm
  const w = 2*Math.PI*6800/sampleRate
  const sections = Array.from({length:4}, (_,k)=>{
    const alpha = Math.sin(w) * Math.cos((2*k+1)*Math.PI/16)
    const b = (1-Math.cos(w))/(2*(1+alpha))
    const a1 = -2*Math.cos(w)/(1+alpha)
    const a2 = (1-alpha)/(1+alpha)
    // Keep filter state between adjacent WebCodecs buffers, even for audio
    // packets shorter than a millisecond. Each file gets its own filter.
    let s1 = 0, s2 = 0
    return (pcm:Float32Array)=>{
      for(let i=0;i<pcm.length;i++) {
        const x = pcm[i]*b
        const y = x+s1
        s1 = 2*x-a1*y+s2
        s2 = x-a2*y
        pcm[i] = y
      }
    }
  })
  return (pcm:Float32Array)=>{
    for(const process of sections) process(pcm)
    return pcm
  }
}
