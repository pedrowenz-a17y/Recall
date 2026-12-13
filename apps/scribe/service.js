// The caller supplies the dependencies so the whole HTTP boundary can be tested offline.
export function createService({verify,allowed,convert,now=Date.now}) {
  // Per-instance backpressure, in addition to the explicit access list. No audio logs.
  const usage=new Map()
  return async function serve(req,res) {
    res.set('Cache-Control','private, no-store')
    const reject=code=>res.status(code).json({error:true})
    if(req.method!=='POST')return reject(405)
    const match=/^Bearer ([^\s]+)$/.exec(req.get('Authorization')||'')
    if(!match)return reject(401)
    let identity
    try{identity=await verify(match[1])}catch{return reject(401)}
    if(!identity?.uid||identity.email_verified!==true||!allowed(identity.uid))return reject(403)
    if(req.get('X-Recall-Consent')!=='scribe-v1')return reject(403)
    if(req.path==='/ready')return res.json({ready:true})
    if(req.path!=='/chunk')return reject(404)
    const language=req.get('X-Recall-Language')
    if(!['auto','pt','es','en'].includes(language))return reject(400)
    if(req.get('Content-Type')!=='application/octet-stream')return reject(415)
    const data=req.rawBody
    if(!Buffer.isBuffer(data)||data.length<3200||data.length%2||data.length>12*32000)return reject(400)
    const uid=identity.uid
    const state=usage.get(uid)??{active:false,starts:[]}
    state.starts=state.starts.filter(t=>t>now()-60000)
    if(state.active||state.starts.length>=24)return reject(429)
    state.active=true
    state.starts.push(now())
    usage.set(uid,state)
    const abort=new AbortController()
    res.once('close',()=>abort.abort())
    try{
      const result=await convert({
        file:new File([data],'voice.pcm',{type:'application/octet-stream'}),
        modelId:'scribe_v2',fileFormat:'pcm_s16le_16',tagAudioEvents:false,
        ...(language==='auto'?{}:{languageCode:language}),
        timestampsGranularity:'word'
      },{abortSignal:abort.signal,maxRetries:0,timeoutInSeconds:40})
      if(abort.signal.aborted)return
      if(typeof result?.text!=='string'||result.text.length>4000)return reject(502)
      const duration=data.length/32
      const words=Array.isArray(result.words)?result.words.filter(w=>w?.type==='word'):[]
      const start=Math.round(words[0]?.start*1000)
      const end=Math.round(words.at(-1)?.end*1000)
      const bounds=start>=0&&start<end&&end<=duration?{start,end}:{start:0,end:duration}
      return res.json({text:result.text.trim(),...bounds})
    }catch(error){
      if(!abort.signal.aborted)return reject(error?.statusCode===429?429:502)
    }finally{state.active=false}
  }
}
