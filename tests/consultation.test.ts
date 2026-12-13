import test from 'node:test'
import assert from 'node:assert/strict'
import {cited,findSources,validReference} from '../apps/auth/src/consultation.ts'
test('limita as fontes e rejeita citações inexistentes ou desatualizadas',()=>{
 const list=[{id:'a',title:'Um',text:'[00:48] O orçamento foi aprovado.'},{id:'b',title:'Outro',text:'Orçamento sigiloso.'}]
 const selected=list.slice(0,1)
 const refs=findSources(selected,'orçamento')
 assert.equal(refs.length,1)
 assert.equal(refs[0].time,'00:48')
 assert.equal(findSources(selected,'sigiloso').length,0)
 assert.equal(validReference(list,refs[0]),true)
 assert.equal(validReference([{...list[0],text:'Texto mudou'}],refs[0]),false)
 assert.deepEqual(cited('[R1] [R888] [R1]',refs),refs)
})
