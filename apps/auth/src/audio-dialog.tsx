import { useEffect, useRef, useState } from 'react'
import { AudioLines, CircleStop, FileAudio, HardDrive, Mic, MonitorSpeaker, Play, X } from 'lucide-react'
import { Signal } from './signal'
import { clock, LiveAudio, readAudio, type InputMode, type Meter, type Segment } from './live-audio'

const sources = [
  { key: 'system', label: 'Som do PC', Icon: MonitorSpeaker },
  { key: 'mic', label: 'Microfone', Icon: Mic },
  { key: 'file', label: 'Arquivo', Icon: FileAudio },
] as const

type Phase = 'setup' | 'loading' | 'ready' | 'requesting' | 'listening' | 'paused' | 'failed'
type Job = { samples: Float32Array; source: string; start: number }

export function AudioDialog({ onClose, onTranscript, quick=false }: {
  quick?: boolean
  onClose: () => void
  onTranscript: (title: string, text: string, privateReview:boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const worker = useRef<Worker | null>(null)
  const capture = useRef<LiveAudio | null>(null)
  const jobs = useRef<Job[]>([])
  const [pending, setPending] = useState(0)
  const [phase, setPhase] = useState<Phase>('setup')
  const canShare = !!navigator.mediaDevices?.getDisplayMedia
  const canRecord = !!navigator.mediaDevices?.getUserMedia && 'AudioWorkletNode' in window
  const [mode, setMode] = useState<InputMode>(canShare && canRecord ? 'system' : canRecord ? 'mic' : 'file')
  const [microphone, setMicrophone] = useState(false)
  const [privateReview,setPrivateReview]=useState(quick)
  const [consent, setConsent] = useState(false)
  const [model, setModel] = useState<File>()
  const [audio, setAudio] = useState<File>()
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [segments, setSegments] = useState<Segment[]>([])
  const [meter, setMeter] = useState<Meter>({ elapsed: 0, levels: [] })
  const preview = useRef<HTMLDivElement>(null)
  const isFile = mode === 'file'
  const listening = phase === 'listening'
  const busy = listening || phase === 'requesting' || phase === 'loading' || pending > 0
  const result = segments.map(part => '[' + clock(part.start) + '] ' + part.source + ': ' + part.text).join('\n\n')

  function release() {
    capture.current?.close()
    capture.current = null
    worker.current?.terminate()
    worker.current = null
    jobs.current = []
  }
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    function leave() { release() }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      release()
      node.close()
    }
  }, [])
  useEffect(() => {
    if (!busy && !segments.length) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy, segments.length])
  useEffect(() => {
    if (preview.current) preview.current.scrollTop = preview.current.scrollHeight
  }, [segments])

  function close() {
    if ((listening || segments.length || pending) && !window.confirm('Descartar os trechos desta transcrição?')) return
    release()
    onClose()
  }

  function fail(message: string) {
    release()
    setPhase('failed')
    setPending(0)
    setError(message)
    setStatus('')
  }

  function sendNext() {
    const job = jobs.current[0]
    if (job) worker.current?.postMessage({ samples: job.samples }, [job.samples.buffer])
    setPending(jobs.current.length)
  }

  async function prepare() {
    setError('')
    setStatus(model ? 'Verificando o modelo do PC…' : 'Preparando o Whisper…')
    setPhase('loading')
    let engine: Worker
    try { engine = new Worker('/whisper/audio-v2.js', { type: 'module' }) }
    catch { fail('Este navegador não conseguiu iniciar o Whisper.'); return }
    worker.current = engine
    engine.onerror = () => {
      if (worker.current === engine) fail('O navegador não conseguiu iniciar o Whisper.')
    }
    engine.onmessage = async ({ data }) => {
      if (worker.current !== engine) return
      if (data.error) { fail(data.error); return }
      if (data.status) { setStatus(data.status); return }
      if (data.ready) {
        if (!audio || !isFile) { setPhase('ready'); setStatus(''); return }
        try {
          setStatus('Lendo arquivo…')
          const samples = await readAudio(audio)
          if (worker.current !== engine) return
          setStatus('Transcrevendo no dispositivo…')
          jobs.current.push({ samples, start: 0, source: 'Arquivo' })
          sendNext()
        } catch (reason) {
          if (worker.current === engine) fail(reason instanceof DOMException ? 'Formato inválido. Tente WAV ou MP3.' : String(reason))
        }
        return
      }
      const finished = jobs.current.shift()
      if (!finished) return
      if (isFile && audio) {
        if (!data.text || data.text.length > 100000) { fail('Sem fala reconhecida ou texto muito longo. Tente um trecho menor.'); return }
        release()
        onTranscript(audio.name.replace(/\.[^.]+$/, '').slice(0,140) || 'Transcrição de áudio', data.text, privateReview)
        return
      }
      if (data.text) {
        const { source, start } = finished
        setSegments(items => [...items, { source, start, text: data.text }].sort((a,b) => a.start - b.start))
      }
      setStatus('')
      sendNext()
    }
    engine.postMessage({ type: 'load', file: model })
  }

  async function start() {
    setPhase('requesting')
    setError('')
    const session = new LiveAudio(meter.elapsed, {
      meter: setMeter,
      speech(block, source) {
        const samples = Float32Array.from(block.pcm, value => value / 32768)
        jobs.current.push({ samples, start: block.start_ms, source })
        if (jobs.current.length === 1) sendNext()
        else setPending(jobs.current.length)
        if (jobs.current.length >= 6) session.pause('Pausa automática para concluir os trechos pendentes.')
      },
      paused(elapsed, reason) {
        setPhase('paused')
        setMeter({ elapsed, levels: [] })
        setError(reason)
      },
    })
    capture.current = session
    try {
      await session.start(mode === 'system', mode === 'mic' || microphone)
      if (capture.current === session) setPhase('listening')
    } catch (reason) {
      session.close()
      if (capture.current !== session) return
      setPhase(meter.elapsed ? 'paused' : 'ready')
      if (reason instanceof DOMException) {
        setError(reason.name === 'NotAllowedError'
          ? 'Acesso cancelado ou bloqueado. Permita o uso da fonte de áudio no navegador e tente novamente.'
          : 'Fonte indisponível. Confira o dispositivo e as permissões do navegador.')
      } else setError(reason instanceof Error ? reason.message : 'Não foi possível iniciar a captura.')
    }
  }

  function reset() {
    release()
    setError('')
    setPending(0)
    setStatus('')
    setMeter({ elapsed: 0, levels: [] })
    setPhase('setup')
  }

  return <dialog className="recorder" ref={dialog} aria-labelledby="audio-title" aria-busy={busy}
    onCancel={event => { event.preventDefault(); close() }}>
    <button className="secondary close" aria-label="Fechar" onClick={close}><X size={18}/></button>
    <div className="recorder-heading"><AudioLines className="dialog-icon"/><h2 id="audio-title">Transcrever áudio</h2></div>
    {phase === 'setup' ? <>
      <div className="sources" role="group" aria-label="Fonte de áudio">
        {sources.map(({key,label,Icon}) => <button key={key} className="secondary" aria-pressed={key === mode}
          disabled={(key === 'system' && !canShare) || (key !== 'file' && !canRecord)}
          onClick={() => { setMode(key); setConsent(false); setError('') }}><Icon size={21}/>{label}</button>)}
      </div>
      {(!canShare || !canRecord) && <p>Para compartilhar o som do PC, use o Chrome ou Edge no computador.</p>}
      {mode === 'system' && <>
        <p>Escolha uma aba ou tela e marque <strong>Compartilhar áudio</strong>.</p>
        <label className="check"><input type="checkbox" checked={microphone} onChange={e => setMicrophone(e.target.checked)}/> Incluir meu microfone</label>
      </>}
      {isFile && <label className="audio-picker"><FileAudio size={22}/>{audio?.name || 'Escolher áudio'}
        <small>Até 30 minutos e 64 MB</small>
        <input type="file" accept="audio/*,.m4a,.wav,.mp3,.webm" onChange={event => {
          const selected = event.target.files?.[0]
          setAudio(selected)
          setError(selected && selected.size > 64*1024*1024 ? 'Escolha um arquivo de até 64 MB.' : '')
        }}/>
      </label>}
      <label className="review-option">
        <input type="checkbox" checked={privateReview} onChange={event=>setPrivateReview(event.target.checked)}/>
        <span>Só revisar e copiar<small>Sem histórico, rascunhos ou IA na nuvem.</small></span>
      </label>
      <div className="model-row">
        <HardDrive size={19}/>
        <div><strong>{model ? 'Whisper Small · PC' : 'Whisper Tiny · Automático'}</strong>
          <small>{model ? model.name : 'Download no primeiro uso.'}</small></div>
        {model ? <button className="text-button" onClick={() => setModel(undefined)}>Automático</button> :
        <label className="import-file secondary">Usar modelo do PC<input type="file" accept=".bin" onChange={event => setModel(event.target.files?.[0])}/></label>}
      </div>
      <details className="model-help"><summary>Opções do modelo</summary><p>Para usar o Whisper Small, selecione o arquivo ggml-small-q5_1.bin na pasta whisper do Recall para Windows.</p></details>
      {!isFile && <label className="check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/> Tenho autorização para transcrever esta conversa.</label>}
      <button className="prepare" disabled={isFile ? !audio || !!error : !consent} onClick={() => void prepare()}>
        <AudioLines size={18}/>{isFile ? 'Transcrever arquivo' : 'Preparar Whisper'}
      </button>
    </> : <>
      {phase === 'loading' && <p role="status">{status}</p>}
      {phase === 'requesting' && <p role="status">Aguardando permissão do navegador…</p>}
      {!isFile && phase !== 'loading' && <div className="studio">
        <div className="studio-bar"><strong>{listening ? 'Capturando' : phase === 'paused' ? 'Pausado' : phase === 'ready' ? 'Whisper pronto' : 'Captura parada'}</strong>
          <time>{clock(meter.elapsed)}</time></div>
        {listening && <Signal level={Math.max(0,...meter.levels)}/>}
        {mode === 'system' && <label>Som compartilhado<meter min="0" max="100" value={meter.levels[0] ?? 0}/></label>}
        {(mode === 'mic' || microphone) && <label>Microfone<meter min="0" max="100" value={meter.levels[mode === 'mic' ? 0 : 1] ?? 0}/></label>}
        {segments.length > 0 && <div className="live-text" ref={preview}>{segments.map(({start,source,text},i) =>
          <p key={i}><strong>{clock(start)} · {source}</strong>{text}</p>)}</div>}
        {pending > 0 && <p role="status">{status || 'Transcrevendo…'} · {pending} na fila</p>}
        {listening && !segments.length && !pending && <p>Aguardando o primeiro trecho…</p>}
        {phase === 'paused' && !pending && !segments.length && <p>Nenhuma fala reconhecida. Confira o nível de áudio e tente novamente.</p>}
      </div>}
      <div className="workspace-actions">
        {phase === 'loading' && <button className="secondary" onClick={reset}>Cancelar transcrição</button>}
        {listening && <button onClick={() => capture.current?.pause()}><CircleStop size={18}/> Parar captura</button>}
        {(phase === 'ready' || phase === 'paused') && <button className={segments.length ? 'secondary' : ''} disabled={pending > 0} onClick={() => void start()}>
          <Play size={16}/>{phase === 'ready' ? 'Iniciar captura' : 'Retomar captura'}
        </button>}
        {!busy && !segments.length && <button className="secondary" onClick={reset}>Alterar fonte ou modelo</button>}
        {!busy && segments.length > 0 && <button disabled={result.length > 100000} onClick={() => onTranscript('Conversa de ' + new Date().toLocaleDateString('pt-BR'), result, privateReview)}>Revisar transcrição</button>}
      </div>
    </>}
    {result.length > 100000 && <p role="alert">A transcrição excede o limite do editor. Copie o texto em partes.</p>}
    {error && <p role="alert">{error}</p>}
    <p className="privacy">Whisper neste dispositivo · O áudio fica aqui.{!privateReview && ' Salvar na conta envia o texto à nuvem.'}</p>
  </dialog>
}
