import { AudioLines, House, LogOut, Menu, MessagesSquare, PanelLeftClose, PanelLeftOpen, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MotionSettings } from './signal'
import { InstallApp } from './pwa'
import { tools, type View } from './insights'

export type Navigation = {
  user: { isAnonymous: boolean; uid?:string }
  route: string
  navigate: (path: string) => void
  demo?: boolean
  leave: () => void
}

export function Sidebar({ navigation, view, select }: {
  navigation: Navigation
  view: View
  select: (view: View, path: string) => void
}) {
  const { user, route, navigate, leave } = navigation
  const [compact, setCompact] = useState(false)
  const [menu, setMenu] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const rail = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!menu) return
    rail.current?.querySelector<HTMLButtonElement>('.mobile-close')?.focus()
    function dismiss(event: Event) {
      if (event.target instanceof Element && !event.target.closest('.account-nav,.menu-toggle')) setMenu(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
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
  const exit = navigation.demo ? 'Voltar ao login' : 'Sair da conta'
  const current = (path: string) => view === 'text' && route === path ? 'page' : undefined
  const label = compact ? 'Expandir barra' : 'Recolher barra'
  return <>
    <header className="mobile-bar">
      <button className="secondary menu-toggle" aria-label="Abrir menu" aria-expanded={menu} ref={toggle} onClick={() => setMenu(true)}><Menu size={20}/></button>
      <span className="brand"><AudioLines size={19}/>Recall</span>
    </header>
    {menu && <div className="rail-shade" aria-hidden="true"/>}
    <nav ref={rail} aria-label="Menu da conta" className={'account-nav' + (compact ? ' compact' : '') + (menu ? ' expanded' : '')}>
      <div className="rail-head">
        <a className="brand" href="/" onClick={event => {
          if (!event.ctrlKey && !event.metaKey && !event.shiftKey) { event.preventDefault(); go('/') }
        }}><AudioLines size={22}/><span>Recall</span></a>
        <button className="rail-toggle" title={label} aria-label={label} onClick={() => setCompact(!compact)}>
          {compact ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
        </button>
        <button className="mobile-close" aria-label="Fechar menu" onClick={() => {setMenu(false); toggle.current?.focus()}}><X size={19}/></button>
      </div>
      <button aria-current={current('/')} title="Início" onClick={() => go('/')}><House size={18}/><span>Início</span></button>
      <button aria-current={current('/conversas')} title="Conversas" onClick={() => go('/conversas')}><MessagesSquare size={18}/><span>Conversas</span></button>
      <hr/>
      {tools.map(({key, label, Icon}) => <button key={key} title={label} aria-current={view === key && route !== '/perfil' ? 'page' : undefined}
        onClick={() => go('/conversas',key)}><Icon size={18}/><span>{label}</span></button>)}
      <div className="rail-space"/>
      <MotionSettings/>
      <InstallApp/>
      <hr/>
      {user.isAnonymous ? <div className="guest-name" title="Sessão temporária"><UserRound size={18}/><span>{navigation.demo ? 'Demonstração' : 'Visitante'}</span></div> :
        <button aria-current={route === '/perfil' ? 'page' : undefined} title="Meu perfil" onClick={() => { setMenu(false); navigate('/perfil') }}>
          <UserRound size={18}/><span>Meu perfil</span>
        </button>}
      <button title={exit} onClick={leave}><LogOut size={18}/><span>{exit}</span></button>
    </nav>
  </>
}
