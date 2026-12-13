import test from 'node:test'
import assert from 'node:assert/strict'
import {segments,captions,chapters} from '../apps/auth/src/segments.ts'

test('segmentos preservam milissegundos, ocorrência, locutor e posição',()=>{
  const text='[01:12.340–01:14.567] Ana: Olá!\n\n[01:12.340–01:15.007] Aba: resposta.'
  const rows=segments(text)
  assert.equal(rows[0].start,72340)
  assert.equal(rows[1].speaker,'Aba')
  assert.equal(text.slice(rows[1].offset),rows[1].line)
  assert.notEqual(rows[0].key,rows[1].key)
  assert.equal(rows[0].key,segments(text.replace('Olá','Oi'))[0].key)
  assert.match(captions(rows,false)!,/00:01:12,340 --> 00:01:14,567/)
  assert.match(captions(rows,true)!,/^WEBVTT/)
})
test('legendas recusam intervalos ausentes, invertidos, inválidos e fora de ordem',()=>{
  for(const text of ['[00:30] Oi','[00:31–00:30] Oi','[00:60–01:02] Oi','[00:05–00:07] A\n[00:03–00:07] B'])assert.equal(captions(segments(text),false),undefined)
})
test('capítulos respeitam o texto sem fabricar horários',()=>{
  const rows=segments('Primeiro\nSegundo\nÚltimo')
  const list=chapters(rows,{[rows[1].key]:{chapter:'Intervenção'}})
  assert.equal(list[0].row.offset,9)
  assert.equal(list[0].row.start,undefined)
})
