import { conversationsTour, editorTour, chooseSourceTour, emptyToolTour, prepareLinksTour } from './workspace-tours'
import { profileTour } from './capture-tours'
import { toolTours } from './tool-tours'
import { useTour } from '../../shared/tour'
import { Wrench,ChevronDown,Search,Plus, AudioLines, House, Menu, MessagesSquare, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AccountMenu } from './account-menu'
import { tools, type View } from './views'

export type Navigation = {
  user: { isAnonymous: boolean; uid?:string; displayName?:string|null; email?:string|null }
  route: string
  navigate: (path: string) => void
  leave: () => void
}

export function Sidebar({ editing,hasText,stored,navigation, view, select, children,search }: {
  editing:boolean
  hasText:boolean
  stored:boolean
  children:React.ReactNode
  search:()=>void
  navigation: Navigation
  view: View
  select: (view: View, path: string) => void
}) {
  const { user, route, leave } = navigation
  const [toolsOpen,toggleTools]=useState(false)
  const key='recall:rail:v1'
  const [prefs]=useState(()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}})
  const [compact,setCompact]=useState(prefs.compact===true)
  const [width,resizeRail]=useState(Math.max(220,Math.min(360,Number(prefs.width)||260)))
  useEffect(()=>{
    document.documentElement.style.setProperty('--library-width',width+'px')
    try{localStorage.setItem(key,JSON.stringify({width,compact}))}catch{/* session only */}
  },[width,compact])
  const [menu, setMenu] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const rail = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!menu) return
    rail.current?.querySelector<HTMLButtonElement>('.mobile-close')?.focus()
    function dismiss(event: Event) {
      if (event.target instanceof Element && !event.target.closest('.account-nav,.menu-toggle,dialog')) setMenu(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open],.account-popup:popover-open')) {
        setMenu(false)
        toggle.current?.focus()
      }
    }
    const large = matchMedia('(min-width:901px)')
    function resize() { setMenu(false) }
    large.addEventListener('change', resize)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      large.removeEventListener('change', resize)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])

  function go(path: string, next: View = 'text') {
    setMenu(false)
    select(next, path)
  }
  function currentGuide() {
    if(route==='/perfil' && !user.isAnonymous) return profileTour
    if(!editing) {
      if(view!=='text') return chooseSourceTour
      return route==='/app' ? undefined : conversationsTour
    }
    if(view==='text') return editorTour
    if(view==='links' && !stored) return prepareLinksTour
    if(!hasText && view!=='skills' && view!=='reports') return emptyToolTour
    return toolTours[view]
  }
  const tour = useTour(false,()=>setMenu(false),currentGuide(),['/app','/conversas','/perfil'].includes(route))
  const showMenu = menu || tour.target==='conversations' || tour.target==='tools'
  const current = (path: string) => view === 'text' && route === path ? 'page' : undefined
  const label = compact ? 'Expandir barra' : 'Recolher barra'
  return <>
    <header className="mobile-bar">
      <button className="secondary menu-toggle" aria-label="Abrir menu" aria-expanded={showMenu} ref={toggle} onClick={() => setMenu(true)}><Menu size={20}/></button>
      <span className="brand"><AudioLines size={19}/>Recall AI</span>
    </header>
    {showMenu && <div className="rail-shade" aria-hidden="true"/>}
    <nav ref={rail} aria-label="Menu da conta" className={'account-nav' + (compact ? ' compact' : '') + (showMenu ? ' expanded' : '')}>
      <div className="rail-head">
        <a className="brand" href="/app" onClick={event => {
          if (!event.ctrlKey && !event.metaKey && !event.shiftKey) { event.preventDefault(); go('/app') }
        }}><AudioLines size={22}/><span>Recall AI</span></a>
        <button className="rail-toggle" title={label} aria-label={label} onClick={() => setCompact(!compact)}>
          {compact ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
        </button>
        <button className="mobile-close" aria-label="Fechar menu" onClick={() => {setMenu(false); toggle.current?.focus()}}><X size={19}/></button>
      </div>
      <button className="rail-new" aria-current={current('/app')} title="Nova transcrição" onClick={()=>go('/app')}><Plus size={18}/><span>Nova transcrição</span></button>
      {route!=='/app'&&<button title="Início" onClick={() => go('/app')}><House size={18}/><span>Início</span></button>}
      <button title="Buscar" onClick={()=>{setMenu(false);search()}}><Search size={18}/><span>Buscar</span><kbd aria-hidden="true">Ctrl K</kbd></button>
      <button aria-current={current('/conversas')} data-tour="conversations" title="Conversas" onClick={() => go('/conversas')}><MessagesSquare size={18}/><span>Conversas</span></button>

      {!editing&&<button data-tour="tools" title="Ferramentas" aria-expanded={toolsOpen} onClick={()=>toggleTools(!toolsOpen)}><Wrench size={18}/><span>Ferramentas</span><ChevronDown className="rail-arrow" size={15}/></button>}
      {!editing&&toolsOpen&&tools.filter(t=>t.key!=="study"&&t.key!=="report").map(({key,label,Icon})=><button className="tool-shortcut" key={key} title={label} aria-current={view===key?'page':undefined}
        onClick={()=>{toggleTools(false);go('/conversas',key)}}><Icon size={16}/><span>{label}</span></button>)}
      <div onClick={e=>{if((e.target as Element).closest('.lib-entry > button:first-child'))setMenu(false)}}>{children}</div>
      <div className="rail-space"/>
      <div className="tour-dock">
        {tour.meter}
        <AccountMenu onReplay={tour.replay} user={user} navigation={navigation} leave={leave} onNavigate={()=>setMenu(false)}/>
      </div>
      {tour.dialog}
    </nav>
    {!compact && <input className="rail-size" aria-label="Largura da barra" type="range" min="220" max="360" value={width}
      onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){
        e.currentTarget.value=String(e.clientX)
        resizeRail(+e.currentTarget.value)
      }}}
      onChange={e=>resizeRail(+e.target.value)}/>}
  </>
}
