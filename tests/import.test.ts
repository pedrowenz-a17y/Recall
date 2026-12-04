import assert from 'node:assert/strict'
import test from 'node:test'
import { parseTranscript } from '../apps/desktop/src/import.ts'

test('manual text keeps independent paragraphs without invented timestamps', () => {
  assert.deepEqual(parseTranscript('Primeiro trecho.\r\n\r\nSegundo trecho.'), [
    { text: 'Primeiro trecho.' }, { text: 'Segundo trecho.' },
  ])
})

test('SRT and WebVTT preserve cue times and labeled participants', () => {
  assert.deepEqual(parseTranscript('1\n00:00:02,013 --> 00:00:04,010\nOlá.', 'reuniao.srt'),
    [{ speaker: '', text: 'Olá.', start_ms: 2013, end_ms: 4010 }])
  assert.deepEqual(parseTranscript('WEBVTT\n\n00:01.200 --> 00:03.300 align:start\n<v Joana>Vamos começar.</v>', 'reuniao.vtt'),
    [{ speaker: 'Joana', text: 'Vamos começar.', start_ms: 1200, end_ms: 3300 }])
})

test('invalid intervals, timestamp types, formats and empty body are rejected', () => {
  assert.throws(() => parseTranscript('1\n00:00:05,000 --> 00:00:02,000\nOlá.', 'x.srt'), /Intervalo/)
  assert.throws(() => parseTranscript('[{"text":"Oi","start_ms":"1"}]', 'x.json'), /Horário/)
  assert.throws(() => parseTranscript('x', 'x.exe'), /Selecione/)
  assert.throws(() => parseTranscript('[{"text":""}]', 'x.json'), /trechos vazios/)
})
