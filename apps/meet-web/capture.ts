import { GoogleMeetAdapter } from '../browser-extension/src/adapter'

function showCapture() {
  if (document.getElementById('recall-meet-capture')) return
  const host = document.createElement('aside')
  host.id = 'recall-meet-capture'
  host.style.cssText = 'position:fixed;left:16px;top:16px;z-index:2147483647'
  const panel = host.attachShadow({mode:'closed'})
  const bar = document.createElement('div')
  bar.style.cssText = 'background:#172322;color:white;padding:14px;border-radius:10px;font:14px system-ui;max-width:340px'
  const label = document.createElement('p')
  label.textContent = 'Recall · Ative as legendas e confirme a autorização dos participantes.'
  const action = document.createElement('button')
  action.textContent = 'Tenho autorização. Iniciar captura'
  const close = document.createElement('button')
  close.textContent = 'Fechar'
  close.onclick = () => host.remove()
  bar.append(label, action, close)
  panel.append(bar)
  document.body.append(host)
  const adapter = new GoogleMeetAdapter(document)
  const rows = new Map<string,string>()
  const previous = new Map<string,string>()
  let size = 0
  function collect() {
    for (const caption of adapter.read().captions) {
      if (previous.get(caption.key) === caption.text) continue
      previous.set(caption.key, caption.text)
      const line = caption.speaker ? caption.speaker + ': ' + caption.text : caption.text
      const next = size - (rows.get(caption.key)?.length ?? 0) + line.length + (rows.has(caption.key) ? 0 : 2)
      if (next > 99000 || (!rows.has(caption.key) && rows.size >= 3900)) {
        adapter.stop(); label.textContent = 'Limite da conversa atingido. Baixe este trecho.'; return
      }
      rows.set(caption.key, line)
      size = next
    }
    const message = rows.size ? 'Recall · ' + rows.size + ' trechos capturados' : 'Recall · Aguardando legendas novas'
    if (label.textContent !== message) label.textContent = message
  }
  action.onclick = () => {
    close.remove()
    for (const caption of adapter.read().captions) previous.set(caption.key, caption.text)
    action.textContent = 'Concluir e baixar'
    collect()
    adapter.observe(collect)
    const warn = (event: BeforeUnloadEvent) => { if (rows.size) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    action.onclick = () => {
      collect()
      adapter.stop()
      window.removeEventListener('beforeunload', warn)
      if (rows.size) {
        const url = URL.createObjectURL(new Blob([[...rows.values()].join('\n\n')], {type:'text/plain;charset=utf-8'}))
        const link = document.createElement('a')
        link.href = url
        link.download = 'Recall-Meet-' + new Date().toISOString().slice(0,10) + '.txt'
        link.click()
        setTimeout(() => URL.revokeObjectURL(url),60000)
      }
      host.remove()
    }
  }
}
showCapture()
