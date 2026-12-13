const integrity = BUILD_FILES
const files = Object.keys(integrity)
const cacheName = 'recall-shell-' + BUILD_VERSION
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(url => new Request(url, { cache: 'reload', credentials: 'omit', integrity: integrity[url] })))))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('recall-shell-') && key !== cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('message', event => {
  if (event.data !== 'apply-update') return
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (tabs.some(tab => tab.id !== event.source?.id)) event.source?.postMessage('close-other-tabs')
    else await self.skipWaiting()
  })())
})
self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('authorization')) return
  const navigation = request.mode === 'navigate' && ['/', '/app', '/app/', '/conversas', '/perfil'].includes(url.pathname)
  if (!navigation && (url.search || !files.includes(url.pathname))) return
  // Pin each open window to the HTML and assets of one release, even during a deploy.
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const asset = await cache.match(navigation ? '/index.html' : url.pathname)
    // Seeking the public demo offline requires partial responses in WebKit.
    const bytes=request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
    if(asset&&bytes&&url.pathname.endsWith('.mp3')){
      const audio=await asset.blob()
      const start=Number(bytes[1]),end=Math.min(Number(bytes[2]||audio.size-1),audio.size-1)
      if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+audio.size}})
      const headers=new Headers({'Content-Range':'bytes '+start+'-'+end+'/'+audio.size,'Content-Type':'audio/mpeg',
        'Accept-Ranges':'bytes','Content-Length':String(end-start+1)})
      return new Response(audio.slice(start,end+1),{status:206,headers})
    }
    return asset || fetch(request)
  })())
})
