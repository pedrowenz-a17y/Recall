import {ScribeSession,scribeNotice} from './scribe'
import {speechDefault,speechOptions} from './device-preferences'
import { useEffect, useRef, useState } from 'react'
import { AudioLines, CircleStop, FileAudio, HardDrive, Mic, MonitorSpeaker, Play, X } from 'lucide-react'
import { Signal } from './signal'
import { clock, LiveAudio, type InputMode, type Meter, type Segment } from './live-audio'

import {PlaybackCopy,frames,peaksOf,type Media} from './media'
function stamp(ms:number){return clock(ms)+'.'+String(Math.floor(ms)%1000).padStart(3,'0')}
const sources = [
  { key: 'system', label: 'Som do PC', Icon: MonitorSpeaker },
  { key: 'mic', label: 'Microfone', Icon: Mic },
  { key: 'file', label: 'Arquivo', Icon: FileAudio },
] as const

type Phase = 'setup' | 'loading' | 'ready' | 'requesting' | 'listening' | 'paused' | 'failed'
type Job = { samples: Float32Array; source: string; start: number }

export type BatchResult={key:string;title:string;text:string;media?:Media}
type Selection={file:File;title:string;key:string;status:string}
export function AudioDialog({ recorderUser,onBatch,onClose, onTranscript, quick=false,startFile=false,startMic=false }: {
  recorderUser?:import('firebase/auth').User
  onBatch:(result:BatchResult)=>void
  startFile?:boolean
  startMic?:boolean
  quick?: boolean
  onClose: () => void
  onTranscript: (title: string, text: string, privateReview:boolean,media?:Media) => void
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
  const jobs = useRef<Job[]>([])
  const [pending, setPending] = useState(0)
  const [phase, setPhase] = useState<Phase>('setup')
  const canShare = !!navigator.mediaDevices?.getDisplayMedia
  const canRecord = !!navigator.mediaDevices?.getUserMedia && 'AudioWorkletNode' in window
  const [mode, setMode] = useState<InputMode>(startFile?'file':startMic&&canRecord?'mic':canShare && canRecord ? 'system' : canRecord ? 'mic' : 'file')
  const [microphone, setMicrophone] = useState(false)
  const [privateReview,setPrivateReview]=useState(quick)
  const [consent, setConsent] = useState(false)
  const scribe=useRef<ScribeSession|null>(null)
  const blocked=useRef(false)
  const [cloud,setCloud]=useState(false)
  const [interrupted,interrupt]=useState(false)
  const [model, setModel] = useState<File>()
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
  const listening = phase === 'listening'
  const busy = listening || phase === 'requesting' || phase === 'loading' || pending > 0
  const result = segments.map(part => '[' + (part.end===undefined?clock(part.start):stamp(part.start)+'–'+stamp(part.end)) + '] ' + part.source + ': ' + part.text).join('\n\n')

  function release() {
    micTest.current?.close();micTest.current=null
    capture.current?.close()
    capture.current = null
    scribe.current?.close()
    scribe.current=null
    blocked.current=false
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
    if (!busy && !interrupted && !segments.length) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy, interrupted, segments.length])
  useEffect(() => {
    if (preview.current) preview.current.scrollTop = preview.current.scrollHeight
  }, [segments])

  function close() {
    if ((busy || interrupted || segments.length) && !window.confirm('Descartar os trechos desta transcrição?')) return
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
    const session=scribe.current
    if(job&&session){
      if(blocked.current)return
      setPending(jobs.current.length)
      setStatus('Transcrevendo com ElevenLabs…')
      void session.convert(job.samples).then(part=>{
        if(scribe.current!==session)return
        jobs.current.shift()
        if(part.text)setSegments(items=>[...items,{
          text:part.text,source:job.source,start:job.start+part.start,end:job.start+part.end
        }].sort((a,b)=>a.start-b.start))
        setStatus('')
        sendNext()
      }).catch(cause=>{
        if(scribe.current!==session)return
        blocked.current=true
        capture.current?.pause()
        setPending(0)
        setStatus('')
        interrupt(true)
        setError(scribeNotice(cause))
      })
      return
    }
    if (job) worker.current?.postMessage({ samples: job.samples }, [job.samples.buffer])
    setPending(jobs.current.length)
  }

  async function prepareCloud(){
    if(!consent||!recorderUser||privateReview||isFile)return
    stopTest()
    setError('')
    setStatus('Verificando acesso ao ElevenLabs…')
    setPhase('loading')
    const session=new ScribeSession(recorderUser,language)
    scribe.current=session
    try{
      await session.prepare()
      if(scribe.current!==session)return
      setStatus('')
      setPhase('ready')
    }catch(cause){
      if(scribe.current!==session)return
      session.close()
      scribe.current=null
      setError(scribeNotice(cause))
      setPhase('setup')
      setConsent(false)
      setStatus('')
    }
  }

  function retry(){
    blocked.current=false
    interrupt(false)
    setError('')
    sendNext()
  }

  async function prepare() {
    setError('')
    stopTest()
    const pendingFiles=files.filter(v=>v.status!=='Concluído')
    setStatus(model ? 'Verificando o modelo do PC…' : 'Preparando o Whisper…')
    setPhase('loading')
    let engine: Worker
    try { engine = new Worker('/whisper/audio-v2.js', { type: 'module' }) }
    catch { fail('Este navegador não conseguiu iniciar o Whisper.'); return }
    worker.current = engine
    engine.onerror = () => {
      if (worker.current === engine) fail('O navegador não conseguiu iniciar o Whisper.')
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
    engine.postMessage({ type: 'load', file: model,language })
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
        const samples = Float32Array.from(block.pcm, value => value / 32768)
        jobs.current.push({ samples, start: block.start_ms, source })
        if(blocked.current)return
        if (jobs.current.length === 1) sendNext()
        else setPending(jobs.current.length)
        if (jobs.current.length >= 6) session.pause('Pausa automática para concluir os trechos pendentes.')
      },
      paused(elapsed, reason) {
        setPhase('paused')
        setMeter({ elapsed, levels: [] })
        if(!blocked.current)setError(reason)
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
    interrupt(false)
    setCloud(false)
    setConsent(false)
    copy.current=new PlaybackCopy()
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
          onClick={() => { stopTest();setMode(key);setCloud(false); setConsent(false); setError('') }}><Icon size={21}/>{label}</button>)}
      </div>
      {(!canShare || !canRecord) && <p>Para compartilhar o som do PC, use o Chrome ou Edge no computador.</p>}
      {mode === 'system' && <>
        <p>Escolha uma aba ou tela e marque <strong>Compartilhar áudio</strong>.</p>
        <label className="check"><input type="checkbox" checked={microphone} onChange={e => {setMicrophone(e.target.checked);setConsent(false)}}/> Incluir meu microfone</label>
      </>}
      {isFile&&<>
        <label className="audio-picker" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();selectFiles(e.dataTransfer.files)}}>
          <FileAudio size={22}/>Escolher ou soltar arquivos
          <small>Até 512 MB por arquivo com WebCodecs · outros formatos até 64 MB</small>
          <input type="file" multiple={!privateReview} accept="audio/*,video/*,.m4a,.wav,.mp3,.webm,.flac,.mov,.ogg,.aac" onChange={e=>{selectFiles(e.target.files);e.target.value=''}}/>
        </label>
        <div className="batch">{files.map(item=><div key={item.key}>
          <label>{item.file.name} · {(item.file.size/1048576).toFixed(2)} MB · {item.status}
            <input aria-label={'Título de '+item.file.name} maxLength={140} value={item.title} disabled={item.status==='Concluído'}
              onChange={e=>setFiles(files.map(i=>i===item?{...i,title:e.target.value}:i))}/>
          </label>
          <button className="secondary" aria-label={'Remover '+item.file.name} onClick={()=>{setFiles(files.filter(i=>i!==item));setError('')}}><X size={16}/></button>
        </div>)}</div>
        {!privateReview&&files.length>0&&<label className="check"><input type="checkbox" checked={keep} onChange={e=>setKeep(e.target.checked)}/>Manter o áudio para ouvir durante a revisão</label>}
      </>}
      <div className="audio-options"><label>Idioma<select value={language} onChange={e=>setLanguage(e.target.value)}>
        {speechOptions.map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      {!isFile&&(mode==='mic'||microphone)&&devices.length>0&&<label>Entrada<select value={device} onChange={e=>setDevice(e.target.value)}>
        <option value="">Padrão</option>{devices.map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||'Microfone '+(i+1)}</option>)}
      </select></label>}</div>
      {!isFile&&(mode==='mic'||microphone)&&<>
        <button className="secondary" onClick={()=>void testMic()}>{test===undefined?'Testar microfone':'Encerrar teste'}</button>
        {test!==undefined&&<meter aria-label="Nível do teste" value={test} min={0} max={100}/>}
      </>}
      <label className="review-option">
        <input type="checkbox" disabled={files.length>1} checked={privateReview} onChange={event=>{setPrivateReview(event.target.checked);setCloud(false);setConsent(false);setError('')}}/>
        <span>Só revisar e copiar<small>Sem histórico, rascunhos ou IA na nuvem.</small></span>
      </label>
      {!isFile&&!privateReview&&recorderUser&&<div className="audio-options">
        <label>Transcrição<select value={cloud?'scribe':'whisper'} onChange={e=>{
          setCloud(e.target.value==='scribe');setConsent(false);setError('')
        }}>
          <option value="whisper">Whisper · neste dispositivo</option>
          <option value="scribe">ElevenLabs · Scribe v2</option>
        </select></label>
      </div>}
      {!cloud&&<><div className="model-row">
        <HardDrive size={19}/>
        <div><strong>{model ? 'Whisper Small · PC' : 'Whisper Tiny · Automático'}</strong>
          <small>{model ? model.name+' · '+(model.size/1048576).toFixed(1)+' MB' : 'Rápido · download no primeiro uso.'}</small></div>
        {model ? <button className="text-button" onClick={() => setModel(undefined)}>Automático</button> :
        <label className="import-file secondary">Usar modelo do PC<input type="file" accept=".bin" onChange={event => setModel(event.target.files?.[0])}/></label>}
      </div>
      <details className="model-help"><summary>Opções do modelo</summary><p>O Small usa mais memória e pode melhorar o reconhecimento. Para usá-lo, selecione o arquivo ggml-small-q5_1.bin na pasta whisper do Recall para Windows.</p></details></>}
      {!isFile && <label className="check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/> {cloud?'Avisei os participantes e tenho autorização para enviar o áudio à ElevenLabs pelo servidor do Recall.':'Avisei os participantes e tenho autorização para transcrever esta conversa.'}</label>}
      <button className="prepare" disabled={isFile ? !files.some(v=>v.status!=='Concluído') || files.some(v=>!v.title.trim()) || !!error : !consent} onClick={() => cloud?void prepareCloud():void prepare()}>
        <AudioLines size={18}/>{isFile ? files.length>1?'Transcrever lote':'Transcrever arquivo' : cloud?'Verificar acesso ao ElevenLabs':'Preparar Whisper'}
      </button>
    </> : <>
      {isFile&&phase==='loading'&&<><strong>{activeFile}</strong>{files.length>1&&files.map(v=><p key={v.key}>{v.title} · {v.status}</p>)}</>}
      {phase === 'loading' && <p role="status">{status}</p>}
      {phase === 'requesting' && <p role="status">Aguardando permissão do navegador…</p>}
      {!isFile && phase !== 'loading' && <div className="studio">
        <div className="studio-bar"><strong>{listening ? 'Capturando' : phase === 'paused' ? 'Pausado' : phase === 'ready' ? cloud?'ElevenLabs pronto':'Whisper pronto' : 'Captura parada'}</strong>
          <time>{clock(meter.elapsed)}</time></div>
        {listening && <><Signal level={Math.max(0,...meter.levels)}/><small>{mode==='mic'||microphone?devices.find(d=>d.deviceId===device)?.label||'Microfone padrão':'Som compartilhado'}</small>
          {quiet&&<p role="status">Sem sinal há 5 segundos. Confira a entrada.</p>}</>}
        {mode === 'system' && <label>Som compartilhado<meter min="0" max="100" value={meter.levels[0] ?? 0}/></label>}
        {(mode === 'mic' || microphone) && <label>Microfone<meter min="0" max="100" value={meter.levels[mode === 'mic' ? 0 : 1] ?? 0}/></label>}
        {segments.length > 0 && <div className="live-text" ref={preview}>{segments.map(({start,source,text},i) =>
          <p key={i}><strong>{clock(start)} · {source}</strong>{text}</p>)}</div>}
        {pending > 0 && <p role="status">{status || 'Transcrevendo…'} · {pending} na fila</p>}
        {listening && !segments.length && !pending && <p>Aguardando o primeiro trecho…</p>}
        {phase === 'paused' && !interrupted && !pending && !segments.length && <p>Nenhuma fala reconhecida. Confira o nível de áudio e tente novamente.</p>}
      </div>}
      <div className="workspace-actions">
        {phase === 'loading' && <button className="secondary" onClick={reset}>Cancelar transcrição</button>}
        {listening && <button onClick={() => capture.current?.pause()}><CircleStop size={18}/> Parar captura</button>}
        {interrupted&&phase==='paused'&&<>
          <p>O áudio pendente está neste aparelho. Reenviar pode consumir créditos novamente.</p>
          <button onClick={retry}>Reenviar trecho</button>
          {copy.current.length>0&&copy.current.length<=16000*1800&&<button className="secondary" onClick={()=>{
            const media=copy.current.finish()
            if(!media)return
            const link=document.createElement('a')
            link.href=URL.createObjectURL(media.blob)
            link.download='Recall-gravacao.wav'
            link.click()
            setTimeout(()=>URL.revokeObjectURL(link.href),30000)
          }}>Baixar gravação</button>}
          <button className="secondary" onClick={()=>{
            if(!window.confirm('Descartar somente os trechos pendentes e manter o texto já recebido?'))return
            release();interrupt(false);setError('Trechos pendentes descartados.');setPhase('failed')
          }}>Descartar pendentes</button>
        </>}
        {!interrupted&&(phase === 'ready' || phase === 'paused') && <button className={segments.length ? 'secondary' : ''} disabled={pending > 0} onClick={() => void start()}>
          <Play size={16}/>{phase === 'ready' ? 'Iniciar captura' : 'Retomar captura'}
        </button>}
        {!busy && !interrupted && !segments.length && <button className="secondary" onClick={reset}>Alterar fonte ou modelo</button>}
        {!busy && !interrupted && segments.length > 0 && <button disabled={result.length > 100000} onClick={() => onTranscript('Conversa de ' + new Date().toLocaleDateString('pt-BR'), result, privateReview,privateReview?undefined:copy.current.finish())}>Revisar transcrição</button>}
      </div>
    </>}
    {!privateReview&&meter.elapsed>1800000&&<p role="status">Acima de 30 min, só o texto fica disponível na revisão.</p>}
    {result.length > 100000 && <p role="alert">A transcrição excede o limite do editor. Copie o texto em partes.</p>}
    {error && <p role="alert">{error}</p>}
    {phase==='setup'&&isFile&&files.some(v=>v.status==='Concluído')&&<button className="secondary" onClick={close}>Ver arquivos prontos</button>}
    <p className="privacy">{cloud?'ElevenLabs · Envio por trechos durante a gravação. Pode consumir créditos.':'Whisper neste dispositivo · O áudio fica aqui.'}{!privateReview && ' Salvar na conta envia o texto à nuvem.'}</p>
  </dialog>
}
