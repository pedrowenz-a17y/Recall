import test from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error The browser worker ships as native JavaScript.
import {speechWindows, needsReview, transcribeSpeech, reduceHum} from '../apps/auth/public/whisper/voice.js'

test('mantém pausas breves, separa silêncios longos e respeita os limites do áudio',()=>{
  const ranges=speechWindows([{t0:0,t1:50},{t0:80,t1:120},{t0:350,t1:400}],64000)
  assert.deepEqual(ranges,[{from:0,to:23200},{from:52800,to:64000}])
})

test('ruído sem voz não chega ao reconhecedor e blocos sem timestamps conservam posição',async()=>{
  const audio=new Float32Array(64000).fill(.003)
  const quiet=await transcribeSpeech(audio,{detectSpeechData:async()=>[]},()=>assert.fail('Ruído enviado'))
  assert.equal(quiet.text,'')
  const data=await transcribeSpeech(audio,{detectSpeechData:async()=>[{t0:150,t1:250}]},async()=>({text:'Sim.'}))
  assert.deepEqual(data.parts,[{start:1300,end:2750,text:'Sim.'}])
})

test('avisa sobre confiança baixa e repetição sem apagar a fala',async()=>{
  assert.equal(needsReview('Não, não quero.',1),false)
  assert.equal(needsReview('sem sinal '.repeat(6),8),true)
  const data=await transcribeSpeech(new Float32Array(32000).fill(.02),{detectSpeechData:async()=>[{t0:0,t1:200}]},
    async()=>({text:'Talvez.',parts:[{start:40,end:600,text:'Talvez.',avgLogprob:-1.4,noSpeechProb:.5}]}))
  assert.equal(data.text,'[Revisar áudio] Talvez.')
  assert.equal(data.parts[0].start,40)
})

test('o fim além da gravação não elimina o alerta de confiança nem os horários anteriores',async()=>{
  const data=await transcribeSpeech(new Float32Array(32000).fill(.02),{detectSpeechData:async()=>[{t0:0,t1:200}]},
    async()=>({text:'Hoje. Talvez.',parts:[
      {start:0,end:800,text:'Hoje.',avgLogprob:-.2,noSpeechProb:.1},
      {start:900,end:2400,text:'Talvez.',avgLogprob:-.9,noSpeechProb:.3}
    ]}))
  assert.deepEqual(data.parts,[{start:0,end:800,text:'Hoje.'},{start:900,end:2000,text:'[Revisar áudio] Talvez.'}])
})

test('rejeita zumbido de 50 e 60 Hz sem mudar a cópia de áudio ou a fala limpa',()=>{
  const tone=(hz:number,i:number)=>Math.sin(i*2*Math.PI*hz/16000)
  const voice=Float32Array.from({length:32000},(_,i)=>.08*tone(190,i)+.02*tone(1200,i))
  assert.equal(reduceHum(voice),voice)
  for(const hz of [50,60]){
    const input=voice.map((x,i)=>x+.1*tone(hz,i))
    const original=input.slice()
    const out=reduceHum(input)
    const amplitude=(freq:number)=>out.subarray(16000).reduce((s:number,x:number,i:number)=>s+x*tone(freq,i),0)/8000
    assert.ok(Math.abs(amplitude(hz))<.001)
    assert.ok(amplitude(190)>.079)
    assert.ok(amplitude(1200)>.019)
    assert.deepEqual(input,original)
  }
})

test('ignora uma frase incerta que começa só após o fim da gravação já coberta',async()=>{
  const data=await transcribeSpeech(new Float32Array(32000).fill(.02),{detectSpeechData:async()=>[{t0:0,t1:200}]},
    async()=>({text:'Eu concordo. Ruído.',parts:[
      {start:0,end:2100,text:'Eu concordo.',avgLogprob:-.3},
      {start:2100,end:2500,text:'Ruído.',avgLogprob:-1.2}
    ]}))
  assert.deepEqual(data.parts,[{start:0,end:2000,text:'Eu concordo.'}])
})

test('se o relógio do modelo falhar, mantém a resposta para revisão',async()=>{
  const data=await transcribeSpeech(new Float32Array(32000).fill(.02),{detectSpeechData:async()=>[{t0:0,t1:200}]},
    async()=>({text:'Não.',parts:[{start:2050,end:2200,text:'Não.',avgLogprob:-1.2}]}))
  assert.deepEqual(data.parts,[{start:0,end:2000,text:'[Revisar áudio] Não.'}])
})
