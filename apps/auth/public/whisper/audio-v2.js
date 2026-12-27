// The model stays inside this dedicated worker until the recording is closed.
import { transcribeSpeech } from './voice.js'
import { configureWasm, initWhisper, initWhisperVad } from './local/index.js'
let recognize, detector, language='pt'

const small = {label:'Whisper Small', size:190085487, file:'ggml-small-q5_1.bin', cache:'recall-whisper-small-v1',
  sha:'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb'}
const turbo = {label:'Whisper Large v3 Turbo', size:574041195, file:'ggml-large-v3-turbo-q5_0.bin', cache:'recall-whisper-turbo-v1',
  sha:'394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2'}

async function downloadModel(spec) {
  const url = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/' + spec.file
  const cache = await self.caches?.open(spec.cache).catch(() => null)
  const cached = await cache?.match(url).catch(() => null)
  if (cached) {
    try { return await localModel(spec, await cached.blob()) }
    catch (err) {
      if (err.message !== 'model') throw err
      await cache.delete(url).catch(()=>{})
    }
  }
  const response = await fetch(url, {credentials:'omit', referrerPolicy:'no-referrer'})
  if (!response.ok || !response.body) throw Error('download')
  const bytes = new Uint8Array(spec.size)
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
    if (percent !== last) self.postMessage({status:'Carregando ' + spec.label + ' · ' + percent + '%'})
    last = percent
  }
  if (offset !== bytes.length) throw Error('download')
  const blob = new Blob([bytes])
  const transcribe = await localModel(spec, blob, bytes.buffer)
  await cache?.put(url, new Response(blob)).catch(()=>{})
  return transcribe
}

async function localModel(spec, file, buffer) {
  if (file.size !== spec.size) throw new Error('model')
  const bytes = buffer ?? await file.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hash = Array.from(digest, part => part.toString(16).padStart(2, '0')).join('')
  if (hash !== spec.sha) throw new Error('model')
  const url = URL.createObjectURL(file)
  try {
    const model = await initWhisper({ filePath: url, worker: false, cacheModel: false, useGpu: false })
    return async samples => {
      const response = await model.transcribeData(samples, {
        language, audioCtx: 'auto', maxThreads: 1, temperature: 0, temperatureInc: 0, bestOf: 1, suppressBlank: true, suppressNst: true,
        onProgress: percent => self.postMessage({ status: 'Transcrevendo · ' + percent + '%' }),
      }).promise
      const parts=response.segments?.map(s=>({start:s.t0,end:s.t1,text:s.text?.trim(),avgLogprob:s.avgLogprob,noSpeechProb:s.noSpeechProb}))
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
  const spec = data.recognizer === 'turbo' ? turbo : small
  try {
    if (data.type === 'load') {
      configureWasm({worker:false,threads:false})
      language=data.language || "pt"
      recognize = await (data.file ? localModel(spec,data.file)
        : data.recognizer === 'small' || data.recognizer === 'turbo' ? downloadModel(spec) : automaticModel())
      detector = await initWhisperVad({
        filePath: new URL('./local/silero-v6.2.0-ggml.bin',import.meta.url).href,
        worker:false, cacheModel:false, nThreads:1,
      })
      self.postMessage({ ready: true })
    } else {
      self.postMessage(await transcribeSpeech(data.samples, detector, recognize))
    }
  } catch (error) {
    let message = 'Falha ao processar o áudio. Tente um trecho menor ou outro modelo.'
    if (data.type === 'load') message = data.file
      ? 'O navegador não conseguiu abrir o modelo local. Verifique a memória disponível ou use o modo automático.'
      : 'O download do modelo falhou. Confira a conexão ou selecione o modelo do Recall no PC.'
    if (data.type==='load' && spec===turbo) message = 'Não foi possível preparar o modelo Turbo. Confira a conexão e a memória disponível ou escolha Whisper Small.'
    if (data.file && error.message === 'model') message = 'Selecione o arquivo original ' + spec.file + '.'
    self.postMessage({ error: message })
  }
}
