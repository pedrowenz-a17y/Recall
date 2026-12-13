// The model stays inside this dedicated worker until the recording is closed.
let recognize, language='pt'

async function localModel(file) {
  if (file.size !== 190085487) throw new Error('model')
  const bytes = await file.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hash = Array.from(digest, part => part.toString(16).padStart(2, '0')).join('')
  if (hash !== 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb') throw new Error('model')
  const { initWhisper, configureWasm } = await import('./local/index.js')
  configureWasm({ worker: false, threads: false })
  const url = URL.createObjectURL(new Blob([bytes]))
  try {
    const model = await initWhisper({ filePath: url, worker: false, cacheModel: false, useGpu: false })
    return async samples => {
      const response = await model.transcribeData(samples, {
        language, audioCtx: 'auto', maxThreads: 1, temperatureInc: 0, bestOf: 1,
        onProgress: percent => self.postMessage({ status: 'Transcrevendo · ' + percent + '%' }),
      }).promise
      const parts=response.segments?.map(s=>({start:s.t0*10,end:s.t1*10,text:s.text?.trim()}))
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
      recognize = await (data.file ? localModel(data.file) : automaticModel())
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
    if (error.message === 'model') message = 'Selecione o arquivo ggml-small-q5_1.bin original da pasta whisper do Recall.'
    self.postMessage({ error: message })
  }
}
