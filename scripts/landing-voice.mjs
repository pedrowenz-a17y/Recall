// Prepare one public demo asset in an extracted Hosting bundle. No requests or API keys.
import {createHash} from 'node:crypto'
import {readFile,writeFile,stat} from 'node:fs/promises'
import {join} from 'node:path'

// Measure Layer III frames, including variable bitrate. Reject other media before copying.
function duration(mp3) {
  let i=0, seconds=0
  if(mp3.toString('ascii',0,3)==='ID3'){
    i=10+mp3.subarray(6,10).reduce((n,b)=>n*128+(b&127),0)
  }
  while(i+4<mp3.length){
    const version=(mp3[i+1]>>3)&3
    const rate=[44100,48000,32000][(mp3[i+2]>>2)&3]/[4,0,2,1][version]
    const rates=version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]
    const bitrate=rates[mp3[i+2]>>4]
    if(mp3[i]!==255||(mp3[i+1]&230)!==226||!bitrate||!Number.isFinite(rate))break
    const samples=version===3?1152:576
    const size=Math.floor(samples*125*bitrate/rate)+((mp3[i+2]>>1)&1)
    if(i+size>mp3.length)break
    seconds+=samples/rate
    i+=size
  }
  return seconds
}

async function install(){
  const path=process.argv[2]||'voz.mp3'
  const file=await stat(path).catch(()=>null)
  if(!file?.isFile()||file.size>2_000_000||!path.toLowerCase().endsWith('.mp3'))
    throw Error('Escolha o MP3 do exemplo Primeiro episodio, com ate 2 MB.')
  const audio=await readFile(path)
  if(Math.abs(duration(audio)-8.8)>.45)throw Error('Confira o arquivo. O exemplo deve ter cerca de 8,8 segundos em MP3.')
  const root='apps/auth/dist'
  const index=join(root,'index.html')
  const html=await readFile(index,'utf8')
  const id=createHash('sha256').update(audio).digest('hex').slice(0,16)
  const name='cajo-'+id+'.mp3'
  const meta='<meta name="recall-cajo" content="/assets/'+name+'">'
  if(!html.includes('</head>'))throw Error('Extraia o pacote completo do Recall.')
  const next=html.replace(/    <meta name="recall-cajo" content="\/assets\/cajo-[0-9a-f]+\.mp3">\r?\n/g,'')
    .replace('  </head>','    '+meta+'\n  </head>')
  if(!next.includes(meta))throw Error('Versao do site incompativel.')
  await writeFile(join(root,'assets',name),audio)
  await writeFile(index,next)
  try{await import('./build-pwa.mjs')}
  catch(error){await writeFile(index,html);throw error}
  console.log('Voz incluida em Primeiro episodio. O site ainda nao foi publicado.')
}
install().catch(error=>{console.error(error.message);process.exitCode=1})
