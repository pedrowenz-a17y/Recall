import { GuideSettings, PageGuide } from '../../shared/tour'
import { settingsTour } from './workspace-tours'
import {speechDefault,speechOptions,shortcutsEnabled} from './device-preferences'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AudioLines, BookOpen, FileText, Info, Orbit, Settings, ShieldCheck, UserRound, X } from 'lucide-react'
import { MotionSettings } from './signal'
import type { Navigation } from './sidebar'

function DeviceSettings(){
  const [shortcuts,toggle]=useState(shortcutsEnabled)
  const [language,set]=useState(speechDefault)
  const [notice,warn]=useState('')
  const [usage,size]=useState('')
  useEffect(()=>{
    navigator.storage?.estimate?.().then(({usage,quota})=>{
      if(usage!==undefined&&quota)size((usage/1048576).toFixed(1)+' MB usados de aproximadamente '+Math.round(quota/1048576)+' MB disponíveis para o site.')
    }).catch(()=>{})
  },[])
  return <>
    <label>Idioma padrão do Whisper<select value={language} onChange={e=>{
      try{localStorage.setItem('recall:speech:v1',e.target.value);set(e.target.value);warn('')}
      catch{warn('O navegador bloqueou esta preferência.')}
    }}>{speechOptions.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
    {notice&&<p role="alert">{notice}</p>}
    <h4>Atalhos</h4>
    <label className="check"><input type="checkbox" checked={shortcuts} onChange={e=>{
      try{localStorage.setItem('recall:shortcuts:v1',e.target.checked?'on':'off');toggle(e.target.checked)}
      catch{warn('Não foi possível guardar o ajuste.')}
    }}/>Ativar atalhos do Recall</label>
    <p>Ctrl K abre a busca. Ctrl S salva a conversa. No Mac, use ⌘. Esc fecha a consulta. Fora dos campos de texto, Alt A abre o assistente e Alt P reproduz ou pausa o áudio.</p>
    <h4>Neste navegador</h4>
    <p>{usage} O espaço para texto pode acabar antes desse limite.</p>
    <p>Originais, notas, mapas, relatórios e chats ficam neste navegador sem criptografia própria. No perfil, o backup da conta inclui o histórico local deste aparelho. Proteja o arquivo.</p>
    <h4>Processamento</h4>
    <p>Whisper, Voxtral e Parakeet rodam no aparelho. O download inicial do modelo exige internet. Quando disponível, o Gemini só recebe conteúdo após autorização. Revise o resultado.</p>
  </>
}

function PrivacyContact() {
  const [info,setInfo]=useState<{responsavel:string;contato:string}>()
  useEffect(()=>{
    const stop=new AbortController()
    fetch('/privacidade.json',{signal:stop.signal,credentials:'omit',cache:'no-cache'})
      .then(r=>r.ok?r.json():null).then(value=>{
        if (typeof value?.responsavel==='string' && typeof value.contato==='string') {
          setInfo({responsavel:value.responsavel.trim(),contato:value.contato.trim()})
        }
      }).catch(()=>{})
    return ()=>stop.abort()
  },[])
  if (!info) return null
  const {responsavel,contato}=info
  const url=/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(contato)?'mailto:'+contato:/^https:\/\/[^\s]+$/.test(contato)?contato:null
  return <>
    {responsavel && <><h4>Responsável pelos dados</h4><p>{responsavel}</p></>}
    {url && <a href={url} rel="noreferrer" target="_blank">Contato de privacidade · {contato}</a>}
  </>
}

const sections = [
  ['reading','Leitura',BookOpen],
  ['motion','Animações',Orbit],
  ['device','Áudio e dados',AudioLines],
  ['profile','Perfil',UserRound],
  ['privacy','Privacidade e LGPD',ShieldCheck],
  ['terms','Termos de uso',FileText],
  ['about','Sobre',Info],
] as const
type Section = typeof sections[number][0]
const defaults = {hide:false, large:false, alphabetical:false}
const storageKey = 'recall:reading:v1'
function readPreferences() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || '{}')
    return {hide:value.hide === true, large:value.large === true, alphabetical:value.alphabetical === true}
  } catch { return defaults }
}

export function useReading() {
  const [prefs,setPrefs] = useState(readPreferences)
  useEffect(()=>{
    function refresh() { setPrefs(readPreferences()) }
    window.addEventListener('storage',refresh)
    window.addEventListener('recall-reading',refresh)
    return ()=>{
      window.removeEventListener('storage',refresh)
      window.removeEventListener('recall-reading',refresh)
    }
  },[])
  return prefs
}

function Reading() {
  const prefs = useReading()
  const [error,setError] = useState(false)
  function toggle(key:keyof typeof defaults) {
    try {
      localStorage.setItem(storageKey,JSON.stringify({...prefs,[key]:!prefs[key]}))
      window.dispatchEvent(new Event('recall-reading'))
      setError(false)
    } catch { setError(true) }
  }
  return <>
    <p>Neste navegador</p>
    {([['hide','Ocultar trechos na lista'],['large','Ampliar texto da transcrição'],['alphabetical','Ordenar por título (A–Z)']] as const).map(([key,label])=>
      <label className="preference-row" key={key}>{label}<input type="checkbox" role="switch" checked={prefs[key]} onChange={()=>toggle(key)}/></label>)}
    {error && <p role="alert">O navegador bloqueou o armazenamento das preferências.</p>}
    <div className="key-help"><kbd>Ctrl</kbd> + <kbd>K</kbd> Buscar conversas</div><p>Ctrl ou ⌘ + S salva no editor. Esc fecha painéis. Use Tab e as setas na busca.</p>
  </>
}

export function SettingsMenu({navigation,onNavigate,beforeOpen,publicLinks,onReplay}:{onReplay?:()=>void;navigation?:Navigation;onNavigate?:()=>void;beforeOpen?:()=>void;publicLinks?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [section,setSection] = useState<Section>()
  const sectionLabel = (key: Section, label: string) => navigation && key==='reading' ? 'Geral' : label
  const selected = sections.find(([key])=>key===section)
  const profile = navigation && !navigation.user.isAnonymous
  function close() { dialog.current?.close() }
  function choose(key:Section) {
    setSection(key)
    if (dialog.current) dialog.current.scrollTop=0
  }
  function show(key: Section) {
    beforeOpen?.()
    choose(key)
    dialog.current?.showModal()
  }
  function openProfile() {
    close()
    onNavigate?.()
    navigation?.navigate('/perfil')
  }
  return <>
    {publicLinks ? <>
      <button type="button" aria-haspopup="dialog" onClick={()=>show('about')}>Sobre o Recall</button>
      <button type="button" aria-haspopup="dialog" onClick={()=>show('motion')}>Animações</button>
      <button type="button" aria-haspopup="dialog" onClick={()=>show('privacy')}>Privacidade e LGPD</button>
      <button type="button" aria-haspopup="dialog" onClick={()=>show('terms')}>Termos de uso</button>
    </> : <button type="button" title="Configurações" aria-label="Configurações" aria-haspopup="dialog" className="secondary visuals-button"
      onClick={()=>show('reading')}>
      <Settings size={18}/><span>Configurações</span>
    </button>}
    {createPortal(<dialog ref={dialog} className="preferences" aria-labelledby="preferences-title" onClose={()=>setSection(undefined)}>
      <header><h2 id="preferences-title">Configurações</h2>
        <button className="secondary" aria-label="Fechar configurações" onClick={close}><X size={18}/></button>
      </header>
      <div className="preferences-body">
        <nav aria-label="Seções de configurações">{sections.map(([key,label,Icon])=>
          <button data-tour={`pref-${key}`} key={key} className="secondary" aria-pressed={section===key} onClick={()=>choose(key)}><Icon size={17}/>{sectionLabel(key,label)}</button>)}
        </nav>
        {selected && <section key={section} className="preferences-content">
          <h3>{sectionLabel(selected[0],selected[1])}</h3>
          {section==='reading' && <>
            {navigation && <PageGuide page={settingsTour}/>}
            {onReplay && <button type="button" className="secondary" onClick={()=>{close();onReplay()}}><BookOpen size={16}/>Refazer tutorial</button>}
            {navigation && <GuideSettings/>}
            <Reading/>
          </>}
          {section==='device' && <DeviceSettings/>}
          {section==='motion' && <MotionSettings initial={navigation?'home':'entry'} close={close}/>}
          {section==='profile' && (profile ? <>
            <p>Edite o nome, o tema e os avisos. Exporte seus dados ou restaure um backup.</p>
            <button onClick={openProfile}>Meu perfil</button>
          </> : <>
            <p>{navigation?'Sessão de visitante. Exporte conversas em TXT antes de sair.':'Entre com uma conta verificada para editar seu perfil e gerenciar backups.'}</p>
            <button className="secondary" onClick={close}>{navigation?'Voltar ao Recall':'Voltar ao login'}</button>
          </>)}
          {section==='privacy' && <>
            <PrivacyContact/>
            <h4>Conta e armazenamento</h4>
            <p>O Firebase autentica o acesso. Nome, e-mail, preferências da conta e conversas salvas permitem reconhecer você e sincronizar seus dados. As conversas ficam na conta até a exclusão.</p>
            <p>Originais, chats, mapas, relatórios, notas, pastas, conexões, buscas salvas, arquivo, lixeira, favoritos, etiquetas, estudo e dados antigos de agenda e foco ficam neste navegador e entram no backup da conta. Durante uma captura com conta, o texto reconhecido fica neste navegador até salvar ou descartar, fora do backup e sem criptografia própria. Os demais rascunhos ficam na aba. Leitura e animações são preferências deste dispositivo.</p>
            <h4>Áudio e compartilhamento</h4>
            <p>A transcrição acontece neste dispositivo. Se escolher guardar o arquivo, ele fica no navegador, fora do backup e sem criptografia própria. A lixeira só oculta a conversa neste navegador. Para apagar, selecione a exclusão definitiva.</p><p> Em “Só revisar e copiar”, o Recall descarta o texto ao fechar, sem salvar rascunho ou histórico. A área de transferência pode ser sincronizada pelo sistema. Ao usar o assistente em nuvem, o texto relevante pode ser enviado ao serviço de IA. Quem tiver link e código de uma ata pode ler e repassar a cópia, mesmo após a exclusão do original.</p>
            <h4>Exclusão e cópias</h4>
            <p>Ao excluir a conta, o Recall remove as conversas e preferências na nuvem e os dados locais da conta neste navegador. Fica um registro técnico de exclusão para bloquear novas gravações. Apague arquivos exportados e cópias em outros dispositivos separadamente.</p>
            <h4>Seus direitos</h4>
            <p>A LGPD prevê acesso, correção, informação sobre compartilhamento e, quando aplicável, portabilidade, eliminação e revogação do consentimento. Em Meu perfil, altere o nome, exporte dados ou exclua a conta.</p>
            {profile && <button className="secondary" onClick={openProfile}>Meu perfil</button>}
            <a href="https://www.gov.br/anpd/pt-br" target="_blank" rel="noreferrer">Consultar a ANPD ↗</a>
          </>}
          {section==='terms' && <>
            <h4>Gravações e conteúdo</h4>
            <p>Informe os participantes e obtenha as autorizações necessárias antes de captar áudio, importar textos ou compartilhar atas. Respeite a confidencialidade e os direitos de terceiros.</p>
            <h4>Revisão e segurança</h4>
            <p>Confira transcrições, resumos e datas antes de tomar decisões. Proteja sua conta e envie o código do convite por um canal separado.</p>
            <p>Exporte o que quiser guardar antes de encerrar uma sessão temporária ou excluir a conta.</p>
          </>}
          {section==='about' && <>
            <h4 className="about-recall"><AudioLines size={26}/> Recall</h4>
            <p>Transforme conversas em transcrições, mapas mentais, cartões de estudo e atas.</p>
            <p>Use no navegador ou instale pelo menu. Escolha o modelo ao iniciar a transcrição.</p>
            <button className="secondary" onClick={()=>choose('privacy')}>Ver privacidade</button>
          </>}
        </section>}
      </div>
    </dialog>,document.body)}
  </>
}
