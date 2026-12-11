import { env, pipeline } from './transformers-2.17.2.js'

env.allowLocalModels = false
env.backends.onnx.wasm.numThreads = 1
env.backends.onnx.wasm.wasmPaths = new URL('./', import.meta.url).href

self.onmessage = async ({ data }) => {
  try {
    const recognize = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
      quantized: true,
      progress_callback: event => {
        if (event.status === 'progress' && Number.isFinite(event.progress)) {
          self.postMessage({ status: 'Carregando ' + event.file + ' · ' + Math.round(event.progress) + '%' })
        }
      },
    })
    self.postMessage({ status: 'Transcrevendo no dispositivo…' })
    const result = await recognize(data, { language: 'portuguese', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 })
    self.postMessage({ text: result.text.trim() })
  } catch {
    self.postMessage({ error: 'O Whisper não conseguiu carregar o modelo ou processar este áudio. Verifique sua conexão e a memória disponível.' })
  }
}
