/// <reference types="vite/client" />
import { loadModule } from '@farscrl/hunspell-wasm'
import affixes from '../../../node_modules/dictionary-pt/index.aff?raw'
import words from '../../../node_modules/dictionary-pt/index.dic?raw'
import { reviewSpelling } from './spelling'

self.onmessage = async ({ data: text }: MessageEvent<string>) => {
  try {
    const factory = await loadModule()
    const encoder = new TextEncoder()
    const aff = factory.mountBuffer(encoder.encode(affixes), 'pt_BR.aff')
    const dic = factory.mountBuffer(encoder.encode(words), 'pt_BR.dic')
    const dictionary = factory.create(aff, dic)
    factory.unmount(aff)
    factory.unmount(dic)
    self.postMessage({ suggestions: reviewSpelling(text, dictionary) })
  } catch {
    self.postMessage({ error: true })
  }
}
