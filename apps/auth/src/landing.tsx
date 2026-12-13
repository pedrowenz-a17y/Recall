import exampleAudio from './exemplo.mp3'
import { useEffect, useState, useRef } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, Menu, X, CirclePlay, ArrowRight, AudioLines, FileDown, LockKeyhole, Plus, FileText, AlignLeft, FileCheck2, Network, Cloud, Instagram, Github } from 'lucide-react'
import { InstallApp,ReleaseNotice,useOnline } from './pwa'
import { SettingsMenu } from './settings'
import { useSignalMotion } from './signal'
import { VoiceForm } from './voice-form'
import './landing.css'

// Cue a little before the first phoneme so seeking never cuts off the article.
const cajo=document.querySelector<HTMLMetaElement>('meta[name=recall-cajo]')?.content
const lines=[
  {at:0, text:'Vamos gravar o primeiro episódio na terça-feira.'},
  {at:cajo?2.80:4, text:'A Júlia ficou de revisar o roteiro até segunda.'},
  {at:cajo?5.76:8, text:'O Pedro vai testar os microfones antes da gravação.'},
].map(line=>({...line,stamp:'00:'+String(Math.round(line.at)).padStart(2,'0')}))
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
function Example({step,choose}:{step:number;choose:(step:number)=>void}){
  const player=useRef<HTMLAudioElement>(null)
  const [focus,focusLine]=useState(-1)
  const [download,setDownload]=useState('')
  function revealLine(index: number) {
    if(player.current)player.current.currentTime=lines[index].at
    focusLine(index)
    choose(0)
  }

  function sync(audio: HTMLAudioElement) {
    const next=lines.findIndex(line=>line.at>audio.currentTime)
    focusLine(audio.ended?-1:(next<0?lines.length:next)-1)
  }

  async function pdf(){
    setDownload('Preparando…')
    try{
      const {renderReport}=await import('./reports')
      const file=await renderReport({title:sampleTitle,sources:['Reunião de pauta · Conversa fictícia'],theme:0,en:false,brand:true,cover:false,review:false,
        sections:[{name:'Gravação',body:lines[0].text},{name:'Tarefas',body:lines.slice(1).map(({stamp,text})=>'['+stamp+'] '+text).join('\n')}]},'pdf')
      const link=document.createElement('a')
      const url = URL.createObjectURL(file)
      link.href = url
      link.download = 'Recall - Exemplo.pdf'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      setDownload('')
    }catch{setDownload('Tentar novamente')}
  }
  return <section className="story" id="recursos" tabIndex={-1} aria-labelledby="story-title">
    <div className="story-intro">
      <h2 id="story-title">Da fala ao resumo.</h2>
      <p>Escolha um formato para ver a mesma conversa de outro jeito.</p>
    </div>
    <div className="paper-stage">
      <div className="example-window">
        <div className="paper-caption"><span><AudioLines size={18}/> Recall</span><span>Conversa fictícia</span></div>
        <h3>{sampleTitle}</h3>
        <div className="listen"><audio controls preload="auto" ref={player} src={cajo||exampleAudio} aria-label="Primeiro episódio, voz sintética"
          onTimeUpdate={e=>sync(e.currentTarget)} onSeeked={e=>sync(e.currentTarget)}
          onPlay={e=>sync(e.currentTarget)} onEnded={()=>focusLine(-1)}/>
          <small>{cajo?'Voz sintética · ElevenLabs':'Vozes sintéticas'}</small></div>
        <div className="story-options" role="group" aria-label="Formatos de exemplo">
          {modes.map(({label,icon:Icon},i)=><button type="button" key={label}
            aria-pressed={step===i} onClick={()=>{choose(i);focusLine(-1)}}>
            <Icon size={16}/>{label}
          </button>)}
        </div>
        <div className="paper" key={step}>
          <p className="example-guide" role="status">{modes[step].copy}</p>
          {step === 0 && lines.map(({stamp,text},index) =>
            <button className="sample-jump spoken" type="button" key={stamp} data-mark={index===focus} aria-current={index===focus?'true':undefined} onClick={()=>revealLine(index)}><time>{stamp}</time><span>{text}</span></button>
          )}
          {step === 1 && <>
            <p>Gravação marcada para terça-feira.</p>
            {['Júlia revisa o roteiro até segunda.','Pedro testa os microfones.'].map((text,index) =>
              <button key={text} className="sample-jump" onClick={()=>revealLine(index+1)}>
                {text}<time>{lines[index+1].stamp} <ArrowUpRight size={14}/></time>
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

function PaperScore(){
  return <section className="score" aria-labelledby="score-title">
    <div><h2 id="score-title">Da voz ao documento.</h2>
      <ol>{['Áudio','Transcrição','Revisão','Relatório'].map((v,i)=><li key={v}><span>0{i+1}</span>{v}</li>)}</ol>
    </div>
    <svg viewBox="0 0 440 322" aria-hidden="true">
      <rect x="113" y="15" width="214" height="292" rx="9" className="sheet"/>
      {Array.from({length:36},(_,i)=>{
        const row=Math.floor(i/3),col=i%3
        const h=16+145*Math.sin(Math.PI*i/35)*(.5+.5*Math.cos(i*1.23)**2)
        const x=139+col*54,y=51+row*17+Math.floor(row/4)*14
        const width=row%4===3&&col===2?15:47
        return <rect key={i} className="ink" width="1" height="1" style={{'--wave':'translate('+(45+i*10)+'px,'+(161-h/2)+'px) scale(5,'+h+')',
          '--words':'translate('+(45+col*120)+'px,'+(47+row*20)+'px) scale('+(58+(i*19)%52)+',4)',
          '--end':'translate('+x+'px,'+y+'px) scale('+width+','+(row===0?7:4)+')',
          '--lag':i*11+'ms'} as React.CSSProperties}/>
      })}
    </svg>
  </section>
}

export function Landing(){
  const online = useOnline()
  const motion = useSignalMotion()
  const [step,choose] = useState(0)
  const [menu,setMenu] = useState(false)
  useEffect(()=>{
    document.documentElement.dataset.panels=String(motion.panels)
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries=>{
      for(const entry of entries) if(entry.isIntersecting){
        entry.target.classList.add('in-view')
        observer.unobserve(entry.target)
      }
    },{rootMargin:'0px 0px -4% 0px'})
    document.querySelectorAll('.landing main > section, .public-footer').forEach(el=>observer.observe(el))
    return ()=>observer.disconnect()
  },[motion.panels])
  useEffect(()=>{
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'})
  },[])

  return <div className="landing" id="inicio">
    <a className="skip-to" href="#recursos">Pular para o exemplo</a>
    <ReleaseNotice/>
    <div className="cover-track">
      <div className="cover-frame">
        <header className="public-bar" onKeyDown={e=>{
          if (e.key==='Escape' && menu) {
            setMenu(false)
            document.getElementById('menu-toggle')?.focus()
          }
        }} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenu(false)}}>
          <a className="recall-type" href="#inicio" onClick={()=>setMenu(false)}><AudioLines size={32} strokeWidth={2}/>Recall</a>
          <button type="button" id="menu-toggle" aria-label={menu?'Fechar menu':'Abrir menu'} aria-controls="public-menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}>
            {menu?<X size={21}/>:<Menu size={21}/>}
          </button>
          <nav id="public-menu" aria-label="Sobre o Recall" data-expanded={menu} onClick={()=>setMenu(false)}>
            <a href="#recursos">Como funciona</a>
            <a href="#privacidade">Privacidade</a>
            <a href="#duvidas">Dúvidas</a>
            <a href="#aplicativo">Aplicativo</a>
          </nav>
          <a className="public-login" href="/app">Entrar <ArrowUpRight size={16}/></a>
        </header>
        {!online&&<aside className="offline-banner" role="status">Sem conexão. Login e sincronização indisponíveis.</aside>}
        <section className="cover" aria-labelledby="promise">
          <div className="cover-copy">
            <h1 id="promise"><span>Sua voz,</span> <span>em <em>texto.</em></span></h1>
            <p>Transcreva áudio e vídeo no seu dispositivo.<br/>Crie resumos, mapas mentais e relatórios.</p>
            <div className="cover-actions">
              <a className="try-recall" href="/app?signin=register">Criar conta <ArrowRight size={18}/></a>
              <a href="#recursos"><CirclePlay size={19} strokeWidth={1.6}/>Ver exemplo</a>
            </div>
          </div>
          <VoiceForm sample={lines[0].text}/>
          <a className="down" href="#recursos" aria-label="Ver como funciona"><ArrowDown size={18}/></a>
        </section>
      </div>
    </div>
    <main>
      <Example step={step} choose={choose}/>
      <PaperScore/>
      <section id="privacidade" className="safety">
        <h2>Seu áudio fica<br/>com você.</h2>
        <div className="privacy-points">
          <article>
            <LockKeyhole size={24} strokeWidth={1.5}/>
            <h3>Transcrição local</h3>
            <p>O Whisper roda no aparelho e pode pedir um download inicial. O áudio não é sincronizado automaticamente. Em Revisar e copiar, o texto é temporário.</p>
          </article>
          <article>
            <Cloud size={26} strokeWidth={1.5}/>
            <h3>Seu texto, onde precisar</h3>
            <p>O Firebase sincroniza o texto salvo na conta. O Gemini recebe conteúdo com sua autorização. O navegador não oferece o cofre SQLCipher da versão desktop.</p>
          </article>
        </div>
      </section>
      <section id="duvidas" className="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Dúvidas</h2>
        <div>{faq.map(([q,a])=><details name="questions" key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}</div>
      </section>
      <section id="aplicativo" className="closing" aria-labelledby="closing-title">
        <h2 id="closing-title">Use onde preferir.</h2>
        <p>Abra no navegador ou instale no computador e no celular.</p>
        <div className="cover-actions">
          <a className="try-recall" href="/app">Abrir o Recall <ArrowRight size={18}/></a>
          <InstallApp/>
        </div>
      </section>
    </main>
    <footer className="public-footer">
      <div className="footer-menu">
        <a className="recall-type" href="#inicio"><AudioLines size={30}/>Recall</a>
        <div>
          <h3>Aplicativo</h3>
          <a href="/app">Acessar o Recall</a>
          <a href="#aplicativo">Instalação</a>
          <a href="#duvidas">Dúvidas frequentes</a>
          <a href="#score-title">Da voz ao documento</a>
        </div>
        <div>
          <h3>Recursos</h3>
          {modes.map(({label},index)=><a href="#recursos" key={label} onClick={()=>choose(index)}>{label}</a>)}
        </div>
        <div>
          <h3>Informações</h3>
          <SettingsMenu publicLinks/>
        </div>
        <div className="creator-credit">
          <h3>Quem criou</h3>
          <a href="https://cloudconnectweb.com.br/" target="_blank" rel="noopener noreferrer">Cloud Connect <ArrowUpRight size={14} aria-hidden="true"/></a>
          <a href="https://www.instagram.com/cloudconnectweb/" target="_blank" rel="noopener noreferrer" aria-label="@cloudconnectweb no Instagram">
            <Instagram size={16} aria-hidden="true"/>@cloudconnectweb
          </a>
          <a href="https://github.com/pedrowenz-a17y" target="_blank" rel="noopener noreferrer" aria-label="Pedro Wenz no GitHub">
            <Github size={16} aria-hidden="true"/>Pedro Wenz
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Cloud Connect</span>
        <a href="#inicio">Voltar ao topo <ArrowUp size={15}/></a>
      </div>
    </footer>
  </div>
}
