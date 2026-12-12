import assert from 'node:assert/strict'
import test from 'node:test'
import { withPlan, separatePlan, calendar, validTask } from '../apps/auth/src/plan.ts'

const tasks = [
  {label:'Revisar o áudio | versão final',owner:'Lívia',due:'2028-02-29',done:false},
  {label:'Convidar equipe',owner:'',due:'',done:true},
]
test('as tarefas completam o texto sem alterar frases ou datas', () => {
  const text = 'Rascunho\n\n## Tarefas · Recall\nParte da conversa.'
  assert.deepEqual(separatePlan(withPlan(text,tasks)), {text,tasks})
  assert.deepEqual(separatePlan(text),{text,tasks:[]})
  assert.equal(withPlan(text,[]),text)
  assert.equal(validTask({...tasks[0],due:'2027-02-29'}),false)
  assert.equal(validTask({...tasks[0],label:' '}),false)
})
test('a agenda só exporta prazos abertos e protege os campos e o limite de bytes de cada linha', () => {
  const text = calendar('Revisão\nBEGIN:VEVENT', [
    {...tasks[0],label:'Ações, prazos; '+ 'bônus '.repeat(30)},
    {...tasks[1],due:'2026-01-01'},
    {...tasks[0],due:''},
  ])
  for(const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line)<=75)
  const unwrapped = text.replaceAll('\r\n ','')
  assert.equal(unwrapped.split('\r\nBEGIN:VEVENT').length,2)
  assert.ok(unwrapped.includes('Revisão\\nBEGIN:VEVENT'))
  assert.ok(unwrapped.includes('SUMMARY:Ações\\, prazos\\;'))
  assert.ok(unwrapped.includes('DTSTART;VALUE=DATE:20280229'))
})
