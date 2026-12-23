import test from 'node:test'
import assert from 'node:assert/strict'
import { speechFilter } from '../apps/auth/src/speech-filter.ts'

test('reduz o ruído que viraria uma falsa frequência de fala ao converter arquivos para 16 kHz',()=>{
  for(const rate of [44100,48000]){
    // Without filtering the 13 kHz component aliases to 3 kHz at 16 kHz.
    const tone=(f:number,i:number)=>Math.sin(i*2*Math.PI*f/rate)
    const source=Float32Array.from({length:rate},(_,i)=>.2*tone(1000,i)+.2*tone(13000,i))
    const expected=speechFilter(rate)(source.slice())
    const filter=speechFilter(rate)
    for(let i=0;i<source.length;i+=1024)filter(source.subarray(i,i+1024))
    assert.deepEqual(expected,source)
    const level=(hz:number)=>Math.hypot(
      ...[0,Math.PI/2].map(phase=>source.reduce((sum,x,i)=>sum+x*Math.sin(i*2*Math.PI*hz/rate+phase),0)*2/rate))
    assert.ok(level(1000)>.199)
    assert.ok(level(13000)<.001)
  }
})

test('preserva amostras que já estão na taxa de reconhecimento',()=>{
  const source=Float32Array.from([1,0,-1])
  assert.deepEqual(speechFilter(16000)(source),Float32Array.from([1,0,-1]))
})
