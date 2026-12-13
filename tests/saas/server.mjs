// Serve a production build on loopback with the same navigation fallback as Hosting.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
const root = resolve(process.env.RECALL_TEST_DIST || 'apps/auth/dist')
const types = { '.mp3':'audio/mpeg', '.jpg':'image/jpeg', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4' }
const hosting = JSON.parse(await readFile('firebase.json', 'utf8')).hosting
const emulator = Boolean(process.env.RECALL_TEST_DIST)
let revision = 0
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname
  if (req.method === 'POST' && path === '/__test_release') { revision++; res.writeHead(204).end(); return }
  const file = resolve(root, '.' + (['/', '/app', '/app/', '/conversas', '/perfil','/recall-auth/'].includes(path) ? '/index.html' : path))
  if (!file.startsWith(root + sep)) { res.writeHead(404).end(); return }
  try {
    const data = await readFile(file)
    for (const { key, value } of hosting.headers.find(rule => rule.source === '**').headers) {
      if (key === 'Content-Security-Policy' && emulator) {
        res.setHeader(key, value.replace('connect-src ', 'connect-src http://127.0.0.1:8182 http://127.0.0.1:9099 ').replace('frame-src ', 'frame-src http://127.0.0.1:9099 '))
      } else res.setHeader(key, value)
    }
    res.setHeader('content-type', types[extname(file)] || 'application/octet-stream')
    res.setHeader('cache-control', 'no-store')
    if(path.endsWith('.mp3')){
      res.setHeader('Accept-Ranges','bytes')
      const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
      if(range){
        const from=+range[1],to=Math.min(data.length-1,Number(range[2]||data.length-1))
        if(from>to){res.writeHead(416).end();return}
        res.writeHead(206,{'Content-Range':'bytes '+from+'-'+to+'/'+data.length,'Content-Length':to-from+1}).end(data.subarray(from,to+1))
        return
      }
    }
    res.end(path === '/sw.js' && revision ? data.toString().replace("'recall-shell-'", JSON.stringify('recall-shell-test-' + revision + '-')) : data)
  } catch { res.writeHead(404).end() }
}).listen(Number(process.env.RECALL_TEST_PORT || 4178),'127.0.0.1')
