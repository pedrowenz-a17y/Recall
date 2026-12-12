import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assemble,formats,presets,renderReport,templates} from '../apps/auth/src/reports.ts'

const input = [{title:'Áudio 1',text:'[00:13] Aprovamos a revisão do áudio.\n[01:02] Qual é a duração da gravação?'},
  {title:'Áudio 2',text:'[02:30] A revisão terminou.'}]

test('dez modelos locais com referências a fontes reais e sem completar lacunas',()=>{
  assert.equal(templates.length,10)
  for(const i of templates.keys()){
    const r=assemble(input,i,2,presets[i],false)
    assert.ok(r.sections.length)
    assert.deepEqual(r.sources,['Áudio 1','Áudio 2'])
    for(const section of r.sections)for(const [,time] of section.body.matchAll(/\[(\d+:\d+)\]/g)){
      assert.ok(input.some(s=>s.text.includes(time)))
    }
  }
  assert.deepEqual(assemble([input[1]],0,1,[3],false).sections,[])
})

test('exportação curta e longa, tabela de fontes, caracteres especiais e paginação',async()=>{
  for(const rows of [input,Array.from({length:48},(_,i)=>input[i%2])]){
    const data={title:'Revisão & edição',en:false,brand:true,cover:true,theme:0,review:false,...assemble(rows,2,2,presets[2],false)}
    for(const f of formats){
      const blob=await renderReport(data,f)
      const bytes=Buffer.from(await blob.arrayBuffer())
      if(f==='pdf'){
        assert.equal(bytes.subarray(0,4).toString(),'%PDF')
        assert.ok((bytes.toString('latin1').match(/\/Type \/Page\b/g)??[]).length>=2)
      }else if(f==='docx'){
        assert.equal(bytes.subarray(0,2).toString(),'PK')
        assert.ok(bytes.includes('word/document.xml') && bytes.includes('word/footer1.xml'))
      }else assert.match(bytes.toString(),/duração da gravação/)
    }
  }
})
