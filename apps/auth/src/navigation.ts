import { useEffect, useState } from 'react'
import type { Preferences } from './preferences'

export function useNavigation(theme:Preferences['theme']) {
  const [route, setRoute] = useState(location.pathname)
  useEffect(() => {
    function pop() {
      if (document.querySelector('.recorder[open]')) {
        history.replaceState(null, '', route)
        return
      }
      setRoute(location.pathname)
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [route])
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)')
    const update = () => { document.documentElement.dataset.theme = theme === 'system' ? (mq.matches ? 'light' : 'dark') : theme }
    update(); mq.addEventListener('change', update)
    return () => { mq.removeEventListener('change', update); delete document.documentElement.dataset.theme }
  }, [theme])
  function navigate(path: string) {
    if (path !== location.pathname) history.pushState(null, '', path)
    setRoute(path)
    window.scrollTo(0, 0)
  }
  return {route,navigate}
}
