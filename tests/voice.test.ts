import test from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error The browser worker ships as native JavaScript.
import {speechWindows, needsReview, transcribeSpeech} from '../apps/auth/public/whisper/voice.js'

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
