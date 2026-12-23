import { useEffect, useId, useRef, useState } from 'react'
import { ChevronsUpDown, LogOut, UserRound } from 'lucide-react'
import { SettingsMenu } from './settings'
import { InstallApp } from './pwa'
import type { Navigation } from './sidebar'
import './account-menu.css'

type Props = {
  user: Navigation['user']
  leave: () => void
  navigation?: Navigation
  onReplay?: () => void
  onNavigate?: () => void
}

export function AccountMenu({ user, navigation, leave, onNavigate, onReplay }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const name = user.isAnonymous ? 'Visitante' : user.displayName?.trim() || user.email?.split('@')[0] || 'Minha conta'
  const initials = name.split(/\s+/).slice(0,2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase('pt-BR')
  const detail = user.isAnonymous ? 'Sessão temporária' : user.email

  useEffect(() => {
    const menu = popup.current!
    function close() { menu.hidePopover() }
    function sync() {
      const open = menu.matches(':popover-open')
      setExpanded(open)
      if (open) menu.querySelector('button')?.focus({preventScroll:true})
    }
    menu.addEventListener('toggle',sync)
    window.addEventListener('resize',close)
    return () => {
      menu.removeEventListener('toggle',sync)
      window.removeEventListener('resize',close)
    }
  }, [])

  function dismiss() {
    popup.current?.hidePopover()
    trigger.current?.focus({preventScroll:true})
  }

  return <div className={navigation ? 'profile-dock' : 'profile-header'}>
    <button ref={trigger} type="button" className="account-trigger" popoverTarget={id}
      aria-label="Menu do perfil" aria-expanded={expanded} aria-controls={id} title={name}>
      <i aria-hidden="true">{user.isAnonymous ? <UserRound size={18}/> : initials}</i>
      <b>{name}</b><ChevronsUpDown size={15}/>
    </button>
    <div id={id} ref={popup} popover="auto" role="group" aria-label="Opções da conta" className="account-popup"
      onKeyDown={event=>{
        if (!event.currentTarget.contains(event.target as Node)) return
        if (event.key==='Escape') {
          event.stopPropagation()
          event.preventDefault()
          dismiss()
        }
        if (event.key==='ArrowDown' || event.key==='ArrowUp') {
          event.preventDefault()
          const buttons=Array.from(event.currentTarget.querySelectorAll('button'))
          const index=buttons.indexOf(document.activeElement as HTMLButtonElement)
          buttons[(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus()
        }
      }}>
      <div className="identity"><strong>{name}</strong><small>{detail}</small></div>
      {navigation && !user.isAnonymous && <button type="button" aria-current={navigation.route==='/perfil'?'page':undefined}
        onClick={()=>{dismiss();onNavigate?.();navigation.navigate('/perfil')}}>
        <UserRound size={17}/>Meu perfil
      </button>}
      <SettingsMenu onReplay={onReplay} navigation={navigation} onNavigate={onNavigate} beforeOpen={dismiss}/>
      <InstallApp beforeOpen={dismiss}/>
      <button type="button" className="account-exit" onClick={()=>{dismiss();leave()}}><LogOut size={17}/>Sair da conta</button>
    </div>
  </div>
}
