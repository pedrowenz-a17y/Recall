import assert from 'node:assert/strict'
import test from 'node:test'
import dictionary from 'dictionary-pt'
import { loadModule } from '@farscrl/hunspell-wasm'
import { reviewSpelling } from '../apps/desktop/src/spelling.ts'

test('oferece alternativas pt-BR por ocorrência sem alterar palavras válidas, códigos, endereços ou nomes no texto', async () => {
  const factory = await loadModule()
  const aff = factory.mountBuffer(dictionary.aff, 'pt_BR.aff')
  const dic = factory.mountBuffer(dictionary.dic, 'pt_BR.dic')
  const spell = factory.create(aff, dic)
  try {
    const text = '☎ Hoje tambem falamos de anciedade, tambem. A psicoterapia ajuda. Nome: Dayanna. P-014 e TCC. https://exemplo.test/anciedade ou tambem@exemplo.test.'
    const actual = reviewSpelling(text, spell)
    assert.deepEqual(actual.map(item => item.word), ['tambem', 'anciedade', 'tambem'])
    assert.deepEqual(actual.map(item => item.alternatives[0]), ['também', 'ansiedade', 'também'])
    for (const item of actual) assert.equal(text.slice(item.start, item.start + item.word.length), item.word)
    assert.equal(actual[2].start, text.indexOf('tambem.'))
    assert.deepEqual(reviewSpelling('Na sessão, a avaliação foi concluída.', spell), [])
  } finally {
    spell.dispose()
    factory.unmount(aff)
    factory.unmount(dic)
  }
})
