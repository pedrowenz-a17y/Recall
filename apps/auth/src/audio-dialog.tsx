import { PageGuide } from '../../shared/tour'
import { captureTour } from './capture-tours'
import {speechDefault,speechOptions} from './device-preferences'
import type { LiveRecovery } from './personal'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, ChevronDown, CircleStop, FileAudio, Mic, MonitorSpeaker, Play, SlidersHorizontal, X } from 'lucide-react'
import { supportsVoxtral } from './voxtral'
import { Signal } from './signal'
import { clock, LiveAudio, type InputMode, type Meter, type Segment } from './live-audio'

import {downloadFile} from './plan'
import {PlaybackCopy,frames,peaksOf,type Media} from './media'
function stamp(ms:number){return clock(ms)+'.'+String(Math.floor(ms)%1000).padStart(3,'0')}
const sources = [
  { key: 'system', label: 'Som do PC', Icon: MonitorSpeaker },
  { key: 'mic', label: 'Microfone', Icon: Mic },
  { key: 'file', label: 'Arquivo', Icon: FileAudio },
] as const

type Recognizer = 'turbo' | 'parakeet' | 'voxtral' | 'small' | 'tiny'
const preference = 'recall:recognizer:v1'
function preferredRecognizer(): Recognizer | undefined {
  try {
    const saved = localStorage.getItem(preference)
    if (saved === 'turbo' || saved === 'parakeet' || saved === 'voxtral' || saved === 'small' || saved === 'tiny') return saved
  } catch {}
}

type Phase = 'setup' | 'loading' | 'ready' | 'requesting' | 'listening' | 'paused' | 'failed'
// Live PCM stays compact and retryable until the worker acknowledges this block.
type Job = {source:string;start:number} & ({samples:Float32Array}|{pcm:Blob})

export type BatchResult={key:string;title:string;text:string;media?:Media}
type Selection={file:File;title:string;key:string;status:string}
export function AudioDialog({ recording,onBatch,onClose, onTranscript, quick=false,startFile=false,startMic=false }: {
  recording?:LiveRecovery
  onBatch:(result:BatchResult)=>void
  startFile?:boolean
  startMic?:boolean
  quick?: boolean
  onClose: () => void
  onTranscript: (title: string, text: string, privateReview:boolean,media?:Media,live?:boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const worker = useRef<Worker | null>(null)
  const capture = useRef<LiveAudio | null>(null)
  const [language,setLanguage]=useState(speechDefault)
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([])
  const [device,setDevice]=useState('')
  const copy=useRef(new PlaybackCopy())
  const iterator=useRef<ReturnType<typeof frames>|null>(null)
  useEffect(()=>{navigator.mediaDevices?.enumerateDevices?.().then(d=>setDevices(d.filter(m=>m.kind==='audioinput'&&m.deviceId))).catch(()=>{})},[])
  const [stalled,setStalled]=useState('')
  const jobs = useRef<Job[]>([])
  const [pending, setPending] = useState(0)
  const [phase, setPhase] = useState<Phase>('setup')
  const canShare = !!navigator.mediaDevices?.getDisplayMedia
  const canRecord = !!navigator.mediaDevices?.getUserMedia && 'AudioWorkletNode' in window
  const [mode, setMode] = useState<InputMode>(startFile?'file':startMic&&canRecord?'mic':canShare && canRecord ? 'system' : canRecord ? 'mic' : 'file')
  const [microphone, setMicrophone] = useState(false)
  const [privateReview,setPrivateReview]=useState(quick)
  const [consent, setConsent] = useState(false)
  const [model, setModel] = useState<File>()
  const [choice, setChoice] = useState(preferredRecognizer)
  const [gpu, setGpu] = useState<boolean>()
  useEffect(() => { void supportsVoxtral().then(setGpu) }, [])
  const recognizer = choice ?? (gpu ? 'voxtral' : 'small')
  const voxtral = recognizer === 'voxtral'
  const parakeet = recognizer === 'parakeet'
  const turbo = recognizer === 'turbo'
  const whisper = !voxtral && !parakeet
  const engineName = parakeet ? 'Parakeet' : voxtral ? 'Voxtral' : turbo ? 'Whisper Large v3 Turbo' : recognizer === 'small' ? 'Whisper Small' : 'Whisper Tiny'
  const [files,setFiles]=useState<Selection[]>([])
  const [keep,setKeep]=useState(true)
  const [activeFile,showFile]=useState('')
  const [quiet,setQuiet]=useState(false)
  const [test,setTest]=useState<number>()
  const micTest=useRef<LiveAudio|null>(null)
  function stopTest(){micTest.current?.close();micTest.current=null;setTest(undefined)}
  async function testMic(){
    if(micTest.current){stopTest();return}
    setError('')
    const session=new LiveAudio(0,{meter:m=>{setTest(m.levels[0]);if(m.elapsed>8000)stopTest()},speech:()=>{},paused:stopTest})
    micTest.current=session
    setTest(0)
    try{
      await session.start(false,true,device)
      if(micTest.current===session)setDevices((await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId))
    }catch{if(micTest.current===session){stopTest();setError('Confira o microfone e a permissão de acesso.')}}
  }
  function selectFiles(list:FileList|null){
    if(!list?.length)return
    if(list.length>20||privateReview&&list.length>1){setError(privateReview?'A revisão temporária aceita um arquivo por vez.':'Escolha até 20 arquivos por lote.');return}
    if([...list].some(f=>!f.size||f.size>512*1024*1024)){setError('Escolha arquivos não vazios de até 512 MB cada.');return}
    setError('')
    setFiles(Array.from(list,file=>({file,key:crypto.randomUUID(),title:file.name.replace(/\.[^.]+$/,'').slice(0,140)||'Transcrição',status:'Aguardando'})))
  }
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [segments, setSegments] = useState<Segment[]>([])
  const [meter, setMeter] = useState<Meter>({ elapsed: 0, levels: [] })
  const preview = useRef<HTMLDivElement>(null)
  const isFile = mode === 'file'
  const usesMicrophone = mode === 'mic' || (mode === 'system' && microphone)
  const listening = phase === 'listening'
  const busy = listening || phase === 'requesting' || phase === 'loading' || pending > 0
  const result = useMemo(()=>segments.map(part => '[' + (part.end===undefined?clock(part.start):stamp(part.start)+'–'+stamp(part.end)) + '] ' + part.source + ': ' + part.text).join('\n\n'),[segments])

  const recovery = !privateReview && !isFile ? recording : undefined
  const [title]=useState(()=>'Conversa de ' + new Date().toLocaleDateString('pt-BR'))
  const [checkpoint,setCheckpoint]=useState('')
  const savedOnce=useRef(false)
  function saveDraft(){
    if(!result || !recovery)return
    if(!recovery.save(title,result)){setCheckpoint('failed');return}
    savedOnce.current=true
    setCheckpoint(new Date().toLocaleTimeString('pt-BR'))
  }
  // Commit before painting new text. Do not rely on an unload event to run.
  useLayoutEffect(saveDraft,[recovery,title,result])

  function release() {
    micTest.current?.close();micTest.current=null
    capture.current?.close()
    capture.current = null
    worker.current?.terminate()
    worker.current = null
    void iterator.current?.return(undefined).catch(()=>{})
    iterator.current=null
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
    if (!busy && !segments.length && !meter.elapsed) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy, segments.length,!!meter.elapsed])
  useEffect(() => {
    if (preview.current) preview.current.scrollTop = preview.current.scrollHeight
  }, [segments])

  function close() {
    const warning=savedOnce.current && recovery
      ? 'Descartar a gravação e apagar o rascunho salvo neste navegador? Cancele para continuar ou revisar a transcrição.'
      : 'Descartar a gravação e os trechos desta transcrição?'
    if ((busy || segments.length || meter.elapsed) && !window.confirm(warning)) return
    if(savedOnce.current && recovery && !recovery.discard()){
      setError('Não foi possível descartar o rascunho neste navegador. Confira o armazenamento.')
      return
    }
    release()
    onClose()
  }

  function downloadAudio(){
    const media=copy.current.finish()
    if(!media)return
    const link=document.createElement('a')
    link.href=URL.createObjectURL(media.blob)
    link.download='Recall-'+Date.now()+'.wav'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }

  function fail(message: string) {
    // A recognition failure must not stop the microphone or clear queued audio.
    if (!isFile && capture.current) {
      worker.current?.terminate()
      worker.current=null
      setStalled(message)
      setStatus('')
      return
    }
    release()
    setPhase('failed')
    setPending(0)
    setError(message)
    setStatus('')
  }

  async function sendNext() {
    const engine=worker.current
    const job=jobs.current[0]
    setPending(jobs.current.length)
    if (!job || !engine) return
    try {
      const samples='samples' in job ? job.samples :
        Float32Array.from(new Int16Array(await job.pcm.arrayBuffer()), value=>value/32768)
      if (worker.current===engine && jobs.current[0]===job)
        engine.postMessage({samples},[samples.buffer])
    } catch {
      if (worker.current===engine) fail('Não foi possível ler o trecho pendente.')
    }
  }

  async function prepare(retry=false) {
    if (!retry) setError('')
    setStalled('')
    stopTest()
    const pendingFiles=files.filter(v=>v.status!=='Concluído')
    setStatus(model ? 'Verificando o modelo do PC…' : 'Preparando ' + engineName + '…')
    if(!retry) setPhase('loading')
    let engine: Worker
    const startupError = 'O navegador não conseguiu iniciar o ' + engineName + '.'
    try {
      engine = parakeet
        ? new Worker(new URL('./parakeet.worker.ts', import.meta.url), { type: 'module' })
        : voxtral
        ? new Worker(new URL('./voxtral.worker.ts', import.meta.url), { type: 'module' })
        : new Worker('/whisper/audio-v2.js', { type: 'module' })
    } catch { fail(startupError); return }
    worker.current = engine
    engine.onerror = () => {
      if (worker.current === engine) fail(startupError)
    }
    let lines:string[]=[], peaks:number[]=[],index=0
    let item=pendingFiles[index]
    let audio=item?.file
    function progress(status:string){
      const key=item.key
      setFiles(old=>old.map(v=>v.key===key?{...v,status}:v))
    }
    async function next(status:string){
      progress(status)
      void iterator.current?.return(undefined).catch(()=>{})
      iterator.current=null
      lines=[];peaks=[];setPending(0)
      item=pendingFiles[++index]
      if(!item){
        release();setPhase('setup');showFile('');setStatus('');return
      }
      audio=item.file
      await begin()
    }
    async function begin(){
      progress('Transcrevendo');showFile(item.title)
      iterator.current=frames(audio)
      await advance()
    }
    async function advance(){
      if(!audio||!iterator.current)return
      try{
        const chunk=await iterator.current.next()
        if(worker.current!==engine)return
        if(chunk.done){
          const text=lines.join('\n\n')
          if(!text||text.length>100000){
            const reason=!text?'Sem fala reconhecida.':'Texto acima de 100 mil caracteres. Divida o arquivo.'
            if(files.length>1)await next(reason)
            else fail(reason)
            return
          }
          const media=privateReview||!keep?undefined:{blob:audio,peaks}
          if(files.length>1){
            onBatch({key:item.key,title:item.title,text,media})
            await next('Concluído')
          }else{
            release()
            onTranscript(item.title,text,privateReview,media)
          }
          return
        }
        const {start,samples}=chunk.value
        if(!privateReview)peaks.push(...peaksOf(samples))
        setStatus('Transcrevendo no dispositivo · '+clock(start))
        jobs.current.push({samples,start,source:'Arquivo'})
        sendNext()
      }catch{
        if(worker.current===engine){
          if(files.length>1)await next('Falha na decodificação.')
          else fail('Não foi possível ler a faixa de áudio. Tente WAV ou MP3 de até 64 MB.')
        }
      }
    }
    engine.onmessage = async ({ data }) => {
      if (worker.current !== engine) return
      if (data.error) {
        if(isFile&&files.length>1&&jobs.current.length){jobs.current=[];await next('Falha na transcrição.');return}
        fail(data.error);return
      }
      if (data.status) { setStatus(data.status); return }
      if (data.ready) {
        if (retry) { setStatus('');void sendNext();return }
        if (choice && !model) {
          try { localStorage.setItem(preference, choice) } catch {}
        }
        if (!audio || !isFile) { setPhase('ready'); setStatus(''); return }
        await begin()
        return
      }
      const finished = jobs.current.shift()
      if (!finished) return
      if (isFile && audio) {
        if(data.parts?.length){
          for(const p of data.parts)lines.push('['+stamp(finished.start+p.start)+'–'+stamp(finished.start+p.end)+'] '+p.text)
        }else if(data.text)lines.push('['+clock(finished.start)+'] '+data.text)
        await advance()
        return
      }
      if (data.text) {
        const { source, start } = finished
        const received:Segment[]=data.parts?.length?data.parts.map((part:Segment)=>({source,start:start+part.start,end:start+part.end!,text:part.text})):[{source,start,text:data.text}]
        setSegments(items => [...items,...received].sort((a,b) => a.start - b.start))
      }
      setStatus('')
      sendNext()
    }
    engine.postMessage(!whisper ? { type: 'load' } : { type: 'load', file: model, language, recognizer })
  }

  async function start() {
    setPhase('requesting')
    setError('')
    let last=meter.elapsed
    const session = new LiveAudio(meter.elapsed, {
      meter:m=>{
        if(m.levels.some(level=>level>5))last=m.elapsed
        setQuiet(m.elapsed-last>5000)
        setMeter(m)
      },
      pcm:privateReview?undefined:channels=>copy.current.append(channels),
      speech(block, source) {
        jobs.current.push({ pcm:new Blob([block.pcm]), start: block.start_ms, source })
        if (jobs.current.length === 1) sendNext()
        else setPending(jobs.current.length)
      },
      paused(elapsed, reason) {
        setPhase('paused')
        setMeter({ elapsed, levels: [] })
        setError(reason)
      },
    })
    capture.current = session
    try {
      await session.start(mode === 'system', mode === 'mic' || microphone,device)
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
    showFile('')
    setFiles(f=>f.map(v=>v.status==='Transcrevendo'?{...v,status:'Cancelado'}:v))
    setStalled('')
    copy.current=new PlaybackCopy()
    setMeter({ elapsed: 0, levels: [] })
    setPhase('setup')
  }

  return <dialog className="recorder" ref={dialog} aria-labelledby="audio-title" aria-busy={busy}
    onCancel={event => { event.preventDefault(); close() }}>
    <header className="recorder-heading">
      <AudioLines className="dialog-icon" aria-hidden="true"/>
      <h2 id="audio-title">Transcrever áudio</h2>
      <button className="secondary recorder-close" type="button" aria-label="Fechar" onClick={close}><X size={18}/></button>
    </header>
    {phase === 'setup' ? <div className="recorder-setup">
      {test === undefined && !busy && <PageGuide page={captureTour}/>}
      <div className="sources" data-tour="capture-source" role="group" aria-label="Fonte de áudio">
        {sources.map(({key,label,Icon}) => <button key={key} className="secondary" aria-pressed={key === mode}
          disabled={(key === 'system' && !canShare) || (key !== 'file' && !canRecord)}
          onClick={() => { stopTest();setMode(key); setConsent(false); setError('') }}><Icon size={19}/>{label}</button>)}
      </div>
      {(!canShare || !canRecord) && <p>Para capturar o som do PC, use o Chrome ou Edge no computador.</p>}
      {mode === 'system' && <div className="source-options">
        <p>Escolha a aba da reunião e marque <strong>Compartilhar áudio</strong>.</p>
        <label className="check"><input type="checkbox" checked={microphone} onChange={e => {
          if (!e.target.checked) stopTest()
          setMicrophone(e.target.checked)
        }}/><span>Incluir meu microfone<small>{microphone?'Use fones para evitar eco.':'Somente o áudio da aba.'}</small></span></label>
      </div>}
      {isFile&&<>
        <label className="audio-picker" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();selectFiles(e.dataTransfer.files)}}>
          <FileAudio size={22}/>Escolher ou soltar arquivos
          <small>Até 512 MB para WAV do Recall ou com WebCodecs · demais arquivos até 64 MB</small>
          <input type="file" multiple={!privateReview} accept="audio/*,video/*,.m4a,.wav,.mp3,.webm,.flac,.mov,.ogg,.aac" onChange={e=>{selectFiles(e.target.files);e.target.value=''}}/>
        </label>
        {files.length > 0 && <div className="batch">{files.map(item=><div key={item.key}>
          <label>{item.file.name} · {(item.file.size/1048576).toFixed(2)} MB · {item.status}
            <input aria-label={'Título de '+item.file.name} maxLength={140} value={item.title} disabled={item.status==='Concluído'}
              onChange={e=>setFiles(files.map(i=>i===item?{...i,title:e.target.value}:i))}/>
          </label>
          <button className="secondary" aria-label={'Remover '+item.file.name} onClick={()=>{setFiles(files.filter(i=>i!==item));setError('')}}><X size={16}/></button>
        </div>)}</div>}
        {!privateReview&&files.length>0&&<label className="check"><input type="checkbox" checked={keep} onChange={e=>setKeep(e.target.checked)}/>Manter o áudio para ouvir durante a revisão</label>}
      </>}
      <div className="recognizer" data-tour="capture-model">
        <label>Modelo de transcrição
          <select value={recognizer} disabled={gpu === undefined} onChange={e => {
            setChoice(e.target.value as Recognizer)
            setModel(undefined)
          }}>
            <option value="voxtral" disabled={!gpu}>Mistral · Voxtral Mini 4B</option>
            <option value="small">Whisper Small{model ? ' · PC' : ''}</option>
            <option value="turbo">Whisper Large v3 Turbo{model ? ' · PC' : ' · Beta'}</option>
            <option value="parakeet">NVIDIA · Parakeet v3 (beta)</option>
            <option value="tiny">Whisper Tiny · Leve</option>
          </select>
        </label>
        <p aria-live="polite">
          {gpu === undefined ? 'Verificando compatibilidade…' : <>
            {voxtral ? gpu ? 'Idioma automático · vários GB no primeiro uso.' : 'Voxtral requer WebGPU. Selecione outro modelo.'
              : parakeet ? <>Cerca de 650 MB · Revise falas curtas · <a target="_blank" rel="noopener noreferrer" href="/parakeet-license.txt">Licença</a></>
              : model ? model.name : turbo ? '574 MB no primeiro uso · Exige mais memória. Prefira um computador.' : recognizer === 'small' ? '190 MB no primeiro uso.' : 'Mais leve, com menor precisão.'}
          </>}
        </p>
      </div>
      {(usesMicrophone || whisper) && <details className="recorder-options" onToggle={event => { if (!event.currentTarget.open && micTest.current) stopTest() }}>
        <summary><SlidersHorizontal size={16} aria-hidden="true"/> Configurações de áudio <ChevronDown className="disclosure" size={16} aria-hidden="true"/></summary>
        <div className="recorder-options-body">
          <div className="audio-options">
            {whisper && <label>Idioma<select value={language} onChange={e=>setLanguage(e.target.value)}>
              {speechOptions.map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select></label>}
            {usesMicrophone && devices.length > 0 && <label>Entrada<select value={device} onChange={e=>setDevice(e.target.value)}>
              <option value="">Padrão</option>{devices.map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||'Microfone '+(i+1)}</option>)}
            </select></label>}
          </div>
          {usesMicrophone && <div className="recorder-mic-test">
            <button className="secondary" onClick={()=>void testMic()}>{test===undefined?'Testar microfone':'Encerrar teste'}</button>
            {test!==undefined&&<meter aria-label="Nível do teste" value={test} min={0} max={100}/>}
          </div>}
          {(turbo || recognizer === 'small') && <div className="model-row">
            <div><strong>{engineName}</strong><small>{turbo?'ggml-large-v3-turbo-q5_0.bin':'ggml-small-q5_1.bin'}</small></div>
            {model ? <button className="text-button" onClick={() => setModel(undefined)}>Usar download</button> :
            <label className="import-file secondary">Usar modelo do PC<input type="file" accept=".bin" onChange={event => setModel(event.target.files?.[0])}/></label>}
          </div>}
        </div>
      </details>}
      <div className="recorder-permissions" data-tour="capture-permission">
        <label className="check">
          <input type="checkbox" disabled={files.length>1} checked={privateReview} onChange={event=>setPrivateReview(event.target.checked)}/>
          <span>Só revisar e copiar<small>Sem rascunho automático. Salve antes de fechar.</small></span>
        </label>
        {recovery && <small>Use um perfil do navegador que só você acessa. O texto fica salvo aqui sem criptografia própria, mesmo após sair da conta, até salvar a conversa ou descartar o rascunho.</small>}
        {!isFile && <label className="check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/> Tenho autorização dos participantes para transcrever.</label>}
      </div>
      <button className="prepare" data-tour="capture-prepare" disabled={gpu === undefined || (voxtral && !gpu) || (isFile ? !files.some(v=>v.status!=='Concluído') || files.some(v=>!v.title.trim()) || !!error : !consent)} onClick={() => void prepare()}>
        <AudioLines size={18}/>{isFile ? files.length>1?'Transcrever lote':'Transcrever arquivo' : 'Preparar transcrição'}
      </button>
    </div> : <>
      {isFile&&phase==='loading'&&<><strong>{activeFile}</strong>{files.length>1&&files.map(v=><p key={v.key}>{v.title} · {v.status}</p>)}</>}
      {phase === 'loading' && <p role="status">{status}</p>}
      {phase === 'requesting' && <p role="status">Aguardando permissão do navegador…</p>}
      {!isFile && phase !== 'loading' && <div className="studio">
        <div className="studio-bar"><strong>{listening ? 'Capturando' : phase === 'paused' ? 'Pausado' : phase === 'ready' ? engineName + ' pronto' : 'Captura parada'}</strong>
          <time>{clock(meter.elapsed)}</time></div>
        {listening && <><Signal level={Math.max(0,...meter.levels)}/><small>{mode==='mic'||microphone?devices.find(d=>d.deviceId===device)?.label||'Microfone padrão':'Som compartilhado'}</small>
          {quiet&&<p role="status">Sem sinal há 5 segundos. Confira a entrada.</p>}</>}
        {mode === 'system' && <label>Som compartilhado<meter min="0" max="100" value={meter.levels[0] ?? 0}/></label>}
        {(mode === 'mic' || microphone) && <label>Microfone<meter min="0" max="100" value={meter.levels[mode === 'mic' ? 0 : 1] ?? 0}/></label>}
        {segments.length > 0 && <div className="live-text" ref={preview}>{segments.slice(-20).map(({start,source,text},i) =>
          <p key={i}><strong>{clock(start)} · {source}</strong>{text}</p>)}</div>}
        {recovery && checkpoint && (checkpoint==='failed'
          ? <p role="alert">Falha ao salvar o rascunho. Mantenha a aba aberta. <button className="text-button" onClick={saveDraft}>Tentar salvar de novo</button></p>
          : <small>Texto salvo neste navegador às {checkpoint} · Áudio pendente só nesta aba</small>)}
        {pending > 0 && !stalled && <p role="status">{status || 'Transcrevendo…'} · {pending} na fila</p>}
        {listening && pending >= 6 && !stalled && <p>A gravação continua. O texto está atrasado e pode terminar depois da sessão.</p>}
        {phase==='paused' && pending>0 && !stalled && <p>Áudio capturado. Mantenha esta janela aberta até terminar a transcrição.</p>}
        {stalled && <p role="alert">{stalled} {listening?'A gravação continua. ':''}Os trechos pendentes estão nesta janela.</p>}
        {listening && !segments.length && !pending && <p>Aguardando o primeiro trecho…</p>}
        {phase === 'paused' && !pending && !segments.length && <p>Nenhuma fala reconhecida. Confira o nível de áudio e tente novamente.</p>}
      </div>}
      <div className="workspace-actions">
        {phase === 'loading' && <button className="secondary" onClick={reset}>Cancelar transcrição</button>}
        {listening && <button onClick={() => capture.current?.pause()}><CircleStop size={18}/> Parar captura</button>}
        {stalled && <button className="secondary" onClick={()=>void prepare(true)}>Tentar transcrição novamente</button>}
        {!privateReview && phase==='paused' && meter.elapsed>0 && <button className="secondary" onClick={downloadAudio}>Baixar gravação WAV</button>}
        {(phase === 'ready' || phase === 'paused') && <button className={segments.length ? 'secondary' : ''} disabled={!!stalled} onClick={() => void start()}>
          <Play size={16}/>{phase === 'ready' ? 'Iniciar captura' : 'Retomar captura'}
        </button>}
        {!busy && !segments.length && <button className="secondary" onClick={reset}>Alterar fonte ou modelo</button>}
        {!busy && segments.length > 0 && <button disabled={result.length > 100000} onClick={() => onTranscript(title,result,privateReview,privateReview?undefined:copy.current.finish(),true)}>Revisar transcrição</button>}
      </div>
    </>}
    {!privateReview && phase==='paused' && meter.elapsed>0 && <p className="privacy">O WAV contém o áudio da sessão. Baixe apenas com autorização e guarde em local protegido.</p>}
    {result.length > 100000 && <p role="alert">O texto excede o limite de 100 mil caracteres. Baixe o TXT completo ao terminar e importe em partes.</p>}
    {!isFile && !listening && result && (result.length>100000 || pending>0 || stalled) && <button className="secondary" onClick={()=>downloadFile('Recall',result,'txt')}>{pending?'Baixar TXT parcial':'Baixar TXT completo'}</button>}
    {error && <p role="alert">{error}</p>}
    {whisper && phase==='setup' && language!=='pt' && <button className="text-button" onClick={()=>setLanguage('pt')}>Conversando em português? Usar Português</button>}
    {phase==='setup'&&isFile&&files.some(v=>v.status==='Concluído')&&<button className="secondary" onClick={close}>Ver arquivos prontos</button>}
    <p className="privacy">{recovery ? 'O áudio fica só nesta aba.' : 'O áudio fica neste dispositivo.'}{!privateReview && recording && ' Ao salvar na conta, o texto vai para a nuvem.'}</p>
  </dialog>
}
