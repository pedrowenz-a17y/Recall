// The model stays inside this dedicated worker until the recording is closed.
let recognize, language='pt'

const smallSize = 190085487
const smallUrl = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin'
async function downloadSmall() {
  const cache = await self.caches?.open('recall-whisper-small-v1').catch(() => null)
  const cached = await cache?.match(smallUrl).catch(() => null)
  if (cached) {
    try { return await localModel(await cached.blob()) }
    catch (err) {
      if (err.message !== 'model') throw err
      await cache.delete(smallUrl).catch(()=>{})
    }
  }
  const response = await fetch(smallUrl, {credentials:'omit', referrerPolicy:'no-referrer'})
  if (!response.ok || !response.body) throw Error('download')
  const bytes = new Uint8Array(smallSize)
  const reader = response.body.getReader()
  let offset = 0, last = -1
  for (;;) {
    const {value, done} = await reader.read()
    if (done) break
    if (offset + value.length > bytes.length) {
      await reader.cancel()
      throw Error('download')
    }
    bytes.set(value, offset)
    offset += value.length
    const percent = Math.floor(offset * 100 / bytes.length)
    if (percent !== last) self.postMessage({status:'Carregando Whisper Small · ' + percent + '%'})
    last = percent
  }
  if (offset !== bytes.length) throw Error('download')
  const blob = new Blob([bytes])
  const transcribe = await localModel(blob, bytes.buffer)
  await cache?.put(smallUrl, new Response(blob)).catch(()=>{})
  return transcribe
}

async function localModel(file, buffer) {
  if (file.size !== smallSize) throw new Error('model')
  const bytes = buffer ?? await file.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hash = Array.from(digest, part => part.toString(16).padStart(2, '0')).join('')
  if (hash !== 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb') throw new Error('model')
  const { initWhisper, configureWasm } = await import('./local/index.js')
  configureWasm({ worker: false, threads: false })
  const url = URL.createObjectURL(file)
  try {
    const model = await initWhisper({ filePath: url, worker: false, cacheModel: false, useGpu: false })
    return async samples => {
      const response = await model.transcribeData(samples, {
        language, audioCtx: 'auto', maxThreads: 1, temperatureInc: 0, bestOf: 1,
        onProgress: percent => self.postMessage({ status: 'Transcrevendo · ' + percent + '%' }),
      }).promise
      const parts=response.segments?.map(s=>({start:s.t0,end:s.t1,text:s.text?.trim()}))
      return {text:response.result,parts}
    }
  } finally { URL.revokeObjectURL(url) }
}

async function automaticModel() {
  const { env, pipeline } = await import('./transformers-2.17.2.js')
  env.allowLocalModels = false
  env.backends.onnx.wasm.numThreads = 1
  env.backends.onnx.wasm.wasmPaths = new URL('./', import.meta.url).href
  const pipelineASR = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
    quantized: true,
    progress_callback: event => {
      if (event.status === 'progress' && Number.isFinite(event.progress)) {
        self.postMessage({ status: 'Carregando modelo · ' + Math.round(event.progress) + '%' })
      }
    },
  })
  return async samples => await pipelineASR(samples, {
    language: language==='auto'?undefined:language, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5,
  })
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      language=data.language || "pt"
      recognize = await (data.file ? localModel(data.file) : data.recognizer === 'small' ? downloadSmall() : automaticModel())
      self.postMessage({ ready: true })
    } else {
      if (!data.samples.some(sample=>sample!==0)) { self.postMessage({text:''}); return }
      const {text,parts}=await recognize(data.samples)
      const valid=parts?.length && parts.every(p=>Number.isFinite(p.start)&&p.start>=0&&p.end>p.start&&p.end<=data.samples.length/16+20&&p.text)
      self.postMessage({text:text.trim(),parts:valid?parts:undefined})
    }
  } catch (error) {
    let message = 'Falha ao processar o áudio. Tente um trecho menor ou outro modelo.'
    if (data.type === 'load') message = data.file
      ? 'O navegador não conseguiu abrir o modelo local. Verifique a memória disponível ou use o modo automático.'
      : 'O download do modelo falhou. Confira a conexão ou selecione o modelo do Recall no PC.'
    if (data.file && error.message === 'model') message = 'Selecione o arquivo ggml-small-q5_1.bin original da pasta whisper do Recall.'
    self.postMessage({ error: message })
  }
}
