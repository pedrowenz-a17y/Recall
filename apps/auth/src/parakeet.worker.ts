/// <reference types="vite/client" />
import { fromHub, type ParakeetModel } from 'parakeet.js'
import { env } from 'onnxruntime-web'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url'
import { parakeetModel, recognizeParakeet } from './parakeet'

let model: ParakeetModel

async function load() {
  // The library otherwise downloads its runtime from a CDN. Share the pinned
  // ONNX dependency and ship its matching WASM from the same origin as Recall.
  env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href }
  const loaded = new Map<string, number>()
  let last = -1
  model = await fromHub(parakeetModel, {
    backend: 'wasm', cpuThreads: 1, preprocessorBackend: 'js',
    encoderQuant: 'int8', decoderQuant: 'int8',
    progress(event) {
      loaded.set(event.file, event.loaded)
      const mb = Math.floor([...loaded.values()].reduce((sum, bytes) => sum + bytes, 0) / 1048576)
      if (last === mb) return
      last = mb
      self.postMessage({ status: 'Carregando Parakeet · ' + mb + ' MB' })
    },
  })
  self.postMessage({ ready: true })
}

self.onmessage = async ({ data }) => {
  const loading = data?.type === 'load'
  try {
    if (loading) await load()
    else self.postMessage({ text: await recognizeParakeet(model, data?.samples) })
  } catch {
    self.postMessage({ error: loading
      ? 'Não foi possível carregar o Parakeet. Confira a conexão e o espaço disponível ou escolha o Whisper.'
      : 'O Parakeet não conseguiu transcrever este trecho. Tente novamente ou escolha outro modelo.' })
  }
}
