import { useState } from 'react'
import { ArrowDown, ArrowUpRight, ArrowRight, AudioLines, FileDown, LockKeyhole, Plus, FileText, AlignLeft, FileCheck2 } from 'lucide-react'
import { InstallApp,ReleaseNotice } from './pwa'
import { SettingsMenu } from './settings'
import { VoiceForm } from './voice-form'
import './landing.css'

const lines=[
  ['00:04','Vamos gravar o primeiro episódio na terça-feira.'],
  ['00:19','A Júlia ficou de revisar o roteiro até segunda.'],
  ['00:37','O Pedro vai testar os microfones antes da gravação.'],
]
const modes=[
  {label:'Transcrição',icon:FileText,copy:'Encontre uma fala pelo horário e corrija o texto enquanto ouve.'},
  {label:'Resumo',icon:AlignLeft,copy:'Separe os pontos principais e volte à fala original com um clique.'},
  {label:'Relatório',icon:FileCheck2,copy:'Escolha as seções, revise e exporte em Word, PDF ou texto.'}
]
const faq=[
  ['Preciso instalar o Recall?', 'Você pode usar o navegador ou instalar o Recall pelo menu do aplicativo. As duas opções usam a mesma versão web.'],
  ['Posso transcrever uma reunião?', 'Sim. Em Capturar reunião, selecione a aba e permita o compartilhamento de áudio. A disponibilidade depende do navegador e do dispositivo. Peça autorização aos participantes antes de gravar.'],
  ['Posso usar sem criar conta?', 'Sim. Entre como visitante para testar o Recall. Baixe ou copie o que quiser guardar antes de encerrar a sessão.'],
  ['Como acesso as conversas em outro dispositivo?', 'Entre com a mesma conta verificada e abra Conversas. O texto salvo na conta fica disponível nos seus dispositivos. Os arquivos de áudio permanecem no aparelho de origem.'],
]
const sampleTitle='Primeiro episódio'
function Example(){
  const [step,choose]=useState(0)
  const [focus,focusLine]=useState(-1)
  const [download,setDownload]=useState('')
  async function pdf(){
    setDownload('Preparando…')
    try{
      const {renderReport}=await import('./reports')
      const file=await renderReport({title:sampleTitle,sources:['Reunião de pauta · Exemplo fictício'],theme:0,en:false,brand:true,cover:false,review:false,
        sections:[{name:'Gravação',body:lines[0][1]},{name:'Tarefas',body:lines.slice(1).map(([stamp,line])=>'['+stamp+'] '+line).join('\n')}]},'pdf')
      const link=document.createElement('a')
      const url = URL.createObjectURL(file)
      link.href = url
      link.download = 'Recall - Exemplo.pdf'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      setDownload('')
    }catch{setDownload('Tentar novamente')}
  }
  return <section className="story" id="recursos" aria-labelledby="story-title">
    <div className="story-intro">
      <h2 id="story-title">Uma conversa,<br/>três formatos.</h2>
    </div>
    <div className="paper-stage">
      <div className="example-window">
        <div className="paper-caption"><span><AudioLines size={18}/> Recall</span><span>Exemplo fictício</span></div>
        <h3>{sampleTitle}</h3>
        <div className="story-options" role="group" aria-label="Formatos de exemplo">
          {modes.map(({label,icon:Icon},i)=><button type="button" key={label}
            aria-pressed={step===i} onClick={()=>{choose(i);focusLine(-1)}}>
            <Icon size={16}/>{label}
          </button>)}
        </div>
        <div className="paper" key={step}>
          <p className="example-guide" role="status">{modes[step].copy}</p>
        {step===0?lines.map(([t,line],i)=><p className="spoken" data-mark={i===focus} key={t}><time>{t}</time>{line}</p>):
          step===1?<>
            <p>Gravação marcada para terça-feira.</p>
            {['Júlia revisa o roteiro até segunda.','Pedro testa os microfones.'].map((text,i)=><button key={text} className="sample-jump" onClick={()=>{choose(0);focusLine(i+1)}}>{text}<time>{lines[i+1][0]} <ArrowUpRight size={14}/></time></button>)}
          </>:<>
            <p>Gravação na terça-feira</p>
            <h4>Tarefas</h4>
            <p>Júlia · Revisar o roteiro até segunda.<br/>Pedro · Testar os microfones.</p>
            <button type="button" disabled={download==='Preparando…'} onClick={()=>void pdf()} className="sample-file"><FileDown size={16}/>{download||'Baixar PDF de exemplo'}</button>
          </>}
        </div>
      </div>
    </div>
  </section>
}

export function Landing({guest,busy,error,online}:{guest:()=>void;busy:boolean;error:string;online:boolean}){
  return <div className="landing" id="inicio">
    <header className="public-bar">
      <a className="recall-type" href="#inicio"><AudioLines size={33} strokeWidth={1.85}/>Recall</a>
      <nav aria-label="Sobre o Recall"><a href="#recursos">Como funciona</a><a href="#privacidade">Privacidade</a><a href="#duvidas">Dúvidas</a></nav>
      <a className="public-login" href="/?signin=methods">Entrar <ArrowUpRight size={15}/></a>
    </header>
    <ReleaseNotice/>
    {!online&&<aside className="offline-banner" role="status">Sem conexão. Login e sincronização indisponíveis.</aside>}
    <main>
      <section className="cover" aria-labelledby="promise">
        <div className="cover-copy">
          <h1 id="promise"><span>Sua voz,</span> <span>em texto.</span></h1>
          <p>Transcreva áudio e vídeo no seu dispositivo. Revise a conversa e gere resumos e relatórios.</p>
          <div className="cover-actions">
            <button className="try-recall" disabled={busy||!online} aria-busy={busy} onClick={guest}>{busy?'Abrindo…':'Testar sem conta'} <ArrowRight size={18}/></button>
            <a href="/?signin=register">Criar conta</a>
          </div>
          {error&&<p role="alert">{error}</p>}
        </div>
        <VoiceForm/>
        <a className="down" href="#recursos" aria-label="Ver como funciona"><ArrowDown size={19}/></a>
      </section>
      <Example/>
      <section id="privacidade" className="safety">
        <LockKeyhole size={34} strokeWidth={1.35}/>
        <h2>Seu áudio fica<br/>com você.</h2>
        <p>O Whisper transcreve no aparelho. Use <strong>Revisar e copiar</strong> para sair sem criar histórico ou salve o texto na sua conta para acessar depois.</p>
      </section>
      <section id="duvidas" className="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Dúvidas</h2>
        <div>{faq.map(([q,a])=><details name="questions" key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}</div>
      </section>
    </main>
    <footer className="public-footer">
      <a className="recall-type" href="#inicio"><AudioLines size={24}/>Recall</a>
      <SettingsMenu/><InstallApp/>
    </footer>
  </div>
}
