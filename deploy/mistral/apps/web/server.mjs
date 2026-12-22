import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sirv from 'sirv'

const headers = JSON.parse(readFileSync(new URL('./headers.json',import.meta.url),'utf8'))
const serve = sirv(fileURLToPath(new URL('./public/',import.meta.url)), { etag:true, dotfiles:false })
createServer((req,res) => {
  for (const {key,value} of headers) res.setHeader(key,value)
  if (req.method !== 'HEAD' && req.method !== 'GET') return res.writeHead(405).end()
  const path = req.url.split('?')[0]
  if (path === '/health' || path === '/healthz') return res.writeHead(200).end('ok')
  if (/^\/(app|perfil|conversas|recall-auth)(\/|$)/.test(path)) {
    res.setHeader('X-Robots-Tag','noindex, nofollow')
    if (path.startsWith('/recall-auth')) res.setHeader('Cache-Control','no-store')
    req.url = '/index.html'
  }
  serve(req,res)
}).listen(Number(process.env.PORT || 5173),'0.0.0.0')
