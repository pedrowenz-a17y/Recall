import { SpeechBuffer, type SpeechBlock } from '../../browser-extension/src/speech-buffer'
const workletUrl = new URL('../../browser-extension/public/audio-worklet.js?no-inline', import.meta.url).href

export type InputMode = 'system' | 'mic' | 'file'
export type Meter = { elapsed: number; levels: number[] }
export type Segment = { end?:number; start: number; source: string; text: string }

export function clock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
}

export async function readAudio(file: File) {
  if (!file.size || file.size > 64 * 1024 * 1024) throw new Error('Escolha um arquivo de áudio de até 64 MB.')
  const decoder = new AudioContext({ sampleRate: 16000 })
  try {
    const decoded = await decoder.decodeAudioData(await file.arrayBuffer())
    if (decoded.duration > 1800) throw new Error('Divida o áudio em trechos de até 30 minutos.')
    const mono = new Float32Array(decoded.length)
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const channel = decoded.getChannelData(c)
      for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / decoded.numberOfChannels
    }
    return mono
  } finally { await decoder.close() }
}

type Events = {
  pcm?:(channels:Float32Array[])=>void
  meter: (value: Meter) => void
  speech: (block: SpeechBlock, source: string) => void
  paused: (elapsed: number, reason: string) => void
}

export class LiveAudio {
  private streams: MediaStream[] = []
  private context?: AudioContext
  private node?: AudioWorkletNode
  private buffers: SpeechBuffer[] = []
  private frames: number
  private closed = false
  private stopping = false
  private events: Events

  constructor(elapsed: number, events: Events) {
    this.frames = elapsed * 16
    this.events = events
  }

  private attach(stream: MediaStream) {
    if (this.closed) {
      stream.getTracks().forEach(track => track.stop())
      throw new Error('Captura cancelada.')
    }
    this.streams.push(stream)
  }

  async start(system: boolean, microphone: boolean,device='') {
    const names:string[] = []
    const context = new AudioContext({ sampleRate: 16000 })
    this.context = context
    if (system) {
      const options = { video: true, audio: true, systemAudio: 'include', selfBrowserSurface: 'exclude' }
      const shared = await navigator.mediaDevices.getDisplayMedia(options)
      this.attach(shared)
      const video = shared.getVideoTracks()[0]
      names.push(video?.getSettings().displaySurface === 'browser' ? 'Aba' : 'Computador')
      video?.stop()
      if (!shared.getAudioTracks().length) {
        throw new Error('Nenhum áudio compartilhado. Marque “Compartilhar áudio” no seletor. Se a tela inteira não oferecer som, escolha uma aba.')
      }
    }
    if (microphone) {
      this.attach(await navigator.mediaDevices.getUserMedia({
        audio: { deviceId:device?{exact:device}:undefined,echoCancellation: true, noiseSuppression: true, channelCount: { ideal: 1 } },
      }))
      names.push('Microfone')
    }
    await context.resume()
    await context.audioWorklet.addModule(workletUrl)
    if (this.closed) return
    const node = new AudioWorkletNode(context, 'recall-capture', {
      numberOfInputs: 2, channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1],
    })
    this.node = node
    this.buffers = names.map(name => new SpeechBuffer(this.frames, block => this.events.speech(block, name)))
    this.streams.forEach((stream, index) => {
      const track = stream.getAudioTracks()[0]
      if (track?.readyState !== 'live') throw new Error('O compartilhamento foi encerrado. Escolha a fonte novamente.')
      track.onended = () => this.pause(names[index]==='Microfone'?'Microfone desconectado. Confira a entrada antes de retomar.':'O compartilhamento foi encerrado.')
      const input = context.createMediaStreamSource(new MediaStream([track]))
      if (names[index] === 'Microfone') {
        // Attenuate handling noise before the per-block gain in SpeechBuffer.
        const highpass = context.createBiquadFilter()
        highpass.type = 'highpass'
        highpass.frequency.value = 75
        highpass.Q.value = -3
        input.connect(highpass).connect(node, 0, index)
      } else input.connect(node, 0, index)
    })
    node.onprocessorerror = () => this.finish('O navegador interrompeu o áudio. Revise os últimos trechos.')
    node.port.onmessage = ({ data }: MessageEvent<Float32Array[] | 'stopped'>) => {
      if (this.closed) return
      if (data === 'stopped') { this.finish(this.reason); return }
      // The worklet always posts two arrays, including a silent spare in single-input mode.
      this.events.pcm?.(data.slice(0,this.buffers.length))
      this.frames += data[0].length
      const levels = this.buffers.map((buffer, index) => {
        buffer.push(data[index])
        let energy = 0
        for (const value of data[index]) energy += value * value
        const db = 10 * Math.log10(energy / data[index].length || 1e-10)
        return Math.max(0, Math.min(100, (db + 60) * 2))
      })
      this.events.meter({ elapsed: Math.floor(this.frames / 16), levels })
    }
    node.connect(context.destination)
  }

  private reason = ''
  private timeout?: number
  pause(reason = '') {
    if (this.stopping || this.closed || !this.node) return
    this.stopping = true
    this.reason = reason
    this.stopTracks()
    this.node.port.postMessage('stop')
    this.timeout = window.setTimeout(() => this.finish('Confira o final da captura. O navegador interrompeu o áudio.'), 1500)
  }

  private finish(reason: string) {
    if (this.closed) return
    for (const buffer of this.buffers) buffer.flush()
    this.close()
    this.events.paused(Math.floor(this.frames / 16), reason)
  }

  private stopTracks() {
    for (const stream of this.streams) for (const track of stream.getTracks()) {
      track.onended = null
      track.stop()
    }
  }

  close() {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.timeout)
    this.stopTracks()
    this.node?.port.close()
    this.node?.disconnect()
    void this.context?.close()
  }
}
