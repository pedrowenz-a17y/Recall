import { useEffect, useRef, useState } from 'react'

export function WebCapture({ onTranscript, onImport }: {
  onTranscript: (title: string, text: string) => void
  onImport: () => void
}) {
  const [status, setStatus] = useState('')
  const [running, setRunning] = useState(false)
  const worker = useRef<Worker | null>(null)
  const generation = useRef(0)
  const file = useRef<HTMLInputElement>(null)
  function cancel() {
    generation.current++
    worker.current?.terminate()
    worker.current = null
  }
  useEffect(() => cancel, [])

  async function transcribe(audio: File) {
    cancel()
    const current = generation.current
    setRunning(true)
    setStatus('Lendo áudio…')
    try {
      if (audio.size > 64 * 1024 * 1024) throw new Error('Escolha um arquivo de até 64 MB.')
      const decoder = new AudioContext({ sampleRate: 16000 })
      let decoded: AudioBuffer
      try { decoded = await decoder.decodeAudioData(await audio.arrayBuffer()) }
      finally { await decoder.close() }
      if (current !== generation.current) return
      if (decoded.duration > 1800) throw new Error('Divida o áudio em trechos de até 30 minutos.')
      const mono = new Float32Array(decoded.length)
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const channel = decoded.getChannelData(c)
        for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / decoded.numberOfChannels
      }
      const engine = new Worker('/whisper/transcribe-v1.js', { type: 'module' })
      worker.current = engine
      function finish(message: string) { cancel(); setRunning(false); setStatus(message) }
      engine.onerror = () => finish('Não foi possível iniciar o Whisper neste navegador.')
      engine.onmessage = ({data}) => {
        if (current !== generation.current) return
        if (data.status) { setStatus(data.status); return }
        if (data.error) { finish(data.error); return }
        const text = String(data.text ?? '').trim()
        if (!text || text.length > 100_000) { finish('Nenhuma fala reconhecida ou transcrição acima do limite. Tente um trecho menor.'); return }
        finish('')
        onTranscript(audio.name.replace(/\.[^.]+$/, '').slice(0,140) || 'Transcrição de áudio', text)
      }
      setStatus('Preparando o modelo Whisper…')
      engine.postMessage(mono, [mono.buffer])
    } catch (reason) {
      if (current !== generation.current) return
      cancel(); setRunning(false)
      setStatus(reason instanceof Error && !(reason instanceof DOMException) ? reason.message : 'Não foi possível ler este áudio. Tente um arquivo WAV ou MP3.')
    }
  }
  return <section className="web-capture" aria-busy={running}>
    <details><summary>Transcrever áudio com Whisper</summary>
      <p>Escolha um arquivo com fala em português. No primeiro uso, o navegador baixa o modelo. O áudio é processado neste dispositivo.</p>
      <input ref={file} hidden type="file" accept="audio/*,.m4a,.wav,.mp3,.webm" onChange={e => {
        const audio = e.target.files?.[0]; e.target.value = ''; if (audio) void transcribe(audio)
      }}/>
      <button className="secondary" disabled={running} onClick={() => file.current?.click()}>Escolher áudio</button>
      {running && <button className="text-button" onClick={() => { cancel(); setRunning(false); setStatus('Transcrição cancelada.') }}>Cancelar transcrição</button>}
      <p role="status">{status}</p>
    </details>
    <details><summary>Capturar legendas do Google Meet</summary>
      <p>No Chrome ou Edge do computador, extraia a extensão, abra a página de extensões, ative o modo de desenvolvedor e escolha “Carregar sem compactação”. Selecione a pasta extraída.</p>
      <a href="/Recall-Meet.zip" download>Baixar extensão de legendas</a>
      <p>Na reunião, ative as legendas e clique no ícone da extensão. Com autorização dos participantes, inicie a captura. Antes de sair da reunião, clique em “Concluir e baixar”. Importe o arquivo aqui para revisar.</p>
      <button className="secondary" onClick={onImport}>Importar legendas do Meet</button>
    </details>
  </section>
}
