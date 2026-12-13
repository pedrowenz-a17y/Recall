import { useState } from 'react'
import { ArrowDown, ArrowUpRight, ArrowRight, AudioLines, FileDown, LockKeyhole, Plus, FileText, AlignLeft, FileCheck2, Network, Cloud, Instagram, Github } from 'lucide-react'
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
  {label:'Relatório',icon:FileCheck2,copy:'Escolha as seções, revise e exporte em Word, PDF ou texto.'},
  {label:'Mapa mental',icon:Network,copy:'Conecte ideias e tarefas. Selecione um tópico para abrir a fala de origem.'},
]
const faq=[
  ['Preciso instalar o Recall?', 'Você pode usar o navegador ou instalar o Recall pelo menu do aplicativo. As duas opções usam a mesma versão web.'],
  ['Posso transcrever uma reunião?', 'Sim. Em Capturar reunião, selecione a aba e permita o compartilhamento de áudio. A disponibilidade depende do navegador e do dispositivo. Peça autorização aos participantes antes de gravar.'],
  ['Como acesso as conversas em outro dispositivo?', 'Entre com a mesma conta verificada e abra Conversas. O texto salvo na conta fica disponível nos seus dispositivos. Os arquivos de áudio permanecem no aparelho de origem.'],
]
const sampleTitle='Primeiro episódio'
const topics=['Data da gravação','Revisão do roteiro','Teste de microfones']
function Example(){
  const [step,choose]=useState(0)
  const [focus,focusLine]=useState(-1)
  const [download,setDownload]=useState('')
  function revealLine(index: number) {
    focusLine(index)
    choose(0)
  }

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
      <h2 id="story-title">Da fala à ação.</h2>
      <p>Explore uma conversa fictícia e veja o que você pode fazer com ela.</p>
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
          {step === 0 && lines.map(([stamp,line],index) =>
            <p className="spoken" data-mark={index===focus} key={stamp}><time>{stamp}</time>{line}</p>
          )}
          {step === 1 && <>
            <p>Gravação marcada para terça-feira.</p>
            {['Júlia revisa o roteiro até segunda.','Pedro testa os microfones.'].map((text,index) =>
              <button key={text} className="sample-jump" onClick={()=>revealLine(index+1)}>
                {text}<time>{lines[index+1][0]} <ArrowUpRight size={14}/></time>
              </button>
            )}
          </>}
          {step === 2 && <>
            <p>Gravação na terça-feira</p>
            <h4>Tarefas</h4>
            <p>Júlia · Revisar o roteiro até segunda.<br/>Pedro · Testar os microfones.</p>
            <button type="button" disabled={download==='Preparando…'} onClick={()=>void pdf()} className="sample-file">
              <FileDown size={16}/>{download||'Baixar PDF de exemplo'}
            </button>
          </>}
          {step === 3 && <div className="sample-map">
            <strong>{sampleTitle}</strong>
            <ul>{topics.map((topic,index) => <li key={topic}>
              <button type="button" onClick={()=>revealLine(index)}>{topic}<ArrowUpRight size={14}/></button>
            </li>)}</ul>
          </div>}
        </div>
      </div>
    </div>
  </section>
}

export function Landing({ online }: { online: boolean }){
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
          <p>Transcreva áudio e vídeo no seu dispositivo. Transforme a conversa em resumo, mapa mental ou relatório.</p>
          <div className="cover-actions">
            <a className="try-recall" href="/?signin=register">Criar conta <ArrowRight size={18}/></a>
            <a href="#recursos">Ver exemplo</a>
          </div>
        </div>
        <VoiceForm/>
        <a className="down" href="#recursos" aria-label="Ver como funciona"><ArrowDown size={19}/></a>
      </section>
      <Example/>
      <section id="privacidade" className="safety">
        <h2>Seu áudio fica<br/>com você.</h2>
        <div className="privacy-points">
          <article>
            <LockKeyhole size={24} strokeWidth={1.5}/>
            <h3>Transcrição local</h3>
            <p>O Whisper processa o áudio no seu aparelho. Use Revisar e copiar para levar o texto a outro sistema sem criar histórico.</p>
          </article>
          <article>
            <Cloud size={26} strokeWidth={1.5}/>
            <h3>Seu texto, onde precisar</h3>
            <p>Se escolher salvar na sua conta, o texto fica disponível nos outros dispositivos conectados ao Recall.</p>
          </article>
        </div>
      </section>
      <section id="duvidas" className="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Dúvidas</h2>
        <div>{faq.map(([q,a])=><details name="questions" key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}</div>
      </section>
      <section className="closing" aria-labelledby="closing-title">
        <h2 id="closing-title">Experimente com seu áudio.</h2>
        <a className="try-recall" href="/?signin=methods">Abrir o Recall <ArrowRight size={18}/></a>
      </section>
    </main>
    <footer className="public-footer">
      <a className="recall-type" href="#inicio"><AudioLines size={24}/>Recall</a>
      <div className="creator-credit">
        <span>Criado pela <a href="https://cloudconnectweb.com.br/" target="_blank" rel="noopener noreferrer">Cloud Connect <ArrowUpRight size={14} aria-hidden="true"/></a></span>
        <a href="https://www.instagram.com/cloudconnectweb/" target="_blank" rel="noopener noreferrer" aria-label="@cloudconnectweb no Instagram">
          <Instagram size={17} aria-hidden="true"/>@cloudconnectweb
        </a>
        <a href="https://github.com/pedrowenz-a17y" target="_blank" rel="noopener noreferrer" aria-label="Pedro Wenz no GitHub">
          <Github size={17} aria-hidden="true"/>Pedro Wenz
        </a>
      </div>
      <SettingsMenu/><InstallApp/>
    </footer>
  </div>
}
