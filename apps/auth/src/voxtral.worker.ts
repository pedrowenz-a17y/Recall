/// <reference types="vite/client" />
import { env, Tensor, VoxtralRealtimeForConditionalGeneration, VoxtralRealtimeProcessor, type ProgressInfo } from '@huggingface/transformers'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import { supportsVoxtral, voxtralInputs } from './voxtral'

const checkpoint = 'onnx-community/Voxtral-Mini-4B-Realtime-2602-ONNX'
let processor: VoxtralRealtimeProcessor
let model: VoxtralRealtimeForConditionalGeneration

async function load() {
  if (!await supportsVoxtral()) {
    self.postMessage({ error: 'Voxtral precisa de WebGPU. Ative a aceleração gráfica no Chrome ou Edge ou escolha outro modelo.' })
    return
  }
  env.allowLocalModels = false
  // Use the WebGPU bundle's own JS factory and our same-origin WASM, even under Hosting CSP.
  env.useWasmCache = false
  const wasm = env.backends.onnx.wasm!
  wasm.numThreads = 1
  wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href }
  let last = -1
  function progress_callback(event: ProgressInfo) {
    if (event.status !== 'progress_total') return
    const mb = Math.floor(event.loaded / 1048576)
    if (mb === last) return
    last = mb
    self.postMessage({ status: 'Carregando Voxtral · ' + mb + ' MB' })
  }
  processor = await VoxtralRealtimeProcessor.from_pretrained(checkpoint) as VoxtralRealtimeProcessor
  model = await VoxtralRealtimeForConditionalGeneration.from_pretrained(checkpoint, {
    device: 'webgpu', dtype: 'q4', progress_callback,
  }) as VoxtralRealtimeForConditionalGeneration
  self.postMessage({ ready: true })
}

async function recognize(samples: Float32Array) {
  if (!samples.some(value => value !== 0)) return ''
  const inputs = await voxtralInputs(processor, samples)
  const output = await model.generate({ ...inputs, do_sample: false, stopping_criteria: undefined })
  if (!(output instanceof Tensor)) throw Error('Invalid Voxtral output')
  const [text] = processor.batch_decode(output, { skip_special_tokens: true })
  if (typeof text !== 'string' || text.length > 10000) throw Error('Invalid Voxtral transcript')
  return text.trim()
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') await load()
    else self.postMessage({ text: await recognize(data.samples) })
  } catch {
    self.postMessage({ error: data.type === 'load'
      ? 'Não foi possível carregar o Voxtral. Confira a conexão e a memória da placa de vídeo ou escolha outro modelo.'
      : 'O Voxtral não conseguiu transcrever este trecho. Feche outras abas ou escolha outro modelo.' })
  }
}
