import test from 'node:test'
import assert from 'node:assert/strict'
import { suggestSpelling } from '../apps/desktop/src/glossary.ts'

test('sugere a grafia literal em palavras inteiras e preserva o restante da fala', () => {
  assert.equal(suggestSpelling('Banana, ana e ANA.', 'Ana', 'Anna'), 'Banana, Anna e Anna.')
  assert.equal(suggestSpelling('termômetro e café', 'cafe', 'café'), undefined)
  assert.equal(suggestSpelling('Usar C++ e C+.', 'C++', '$1'), 'Usar $1 e C+.')
  assert.equal(suggestSpelling('Anna.', 'anna', 'Anna'), undefined)
})
