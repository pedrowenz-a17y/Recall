import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eraseDevice, exportDevice, restoreDevice, validateDevice } from '../apps/auth/src/local-backup.ts'

function memory() {
  const data=new Map<string,string>()
  return {
    get length(){return data.size},
    key:(i:number)=>Array.from(data.keys())[i]??null,
    getItem:(k:string)=>data.get(k)??null,
    setItem:(k:string,v:string)=>{data.set(k,v)},
    removeItem:(k:string)=>{data.delete(k)}
  }
}
const deck='deck:'+Array(32).fill('42').join('.')
const meeting={id:'m1',title:'Pauta fictícia',date:'2027-01-10',time:'09:30',minutes:30}
const session={date:'2027-02-01',minutes:25}
const archive={
  organizer:{
    folders:[{id:'f1',title:'Equipe'}],meetings:[meeting],assignments:{c1:'f1'},active:[JSON.stringify(['c1',0,'Tarefa de teste'])],
    sessions:[session,session],clock:{minutes:25,remaining:321,end:0}
  },
  marks:{c1:{star:true,tags:['projeto']}},
  decks:{[deck]:{0:{step:1,due:Date.now()+86400000}}}
}

test('backup completo, recuperação repetida e limpeza limitados ao titular',()=>{
  const store=memory(),tab=memory()
  store.setItem('recall:user:ab:marks','{}')
  store.setItem('recall:reading:v1','{}')
  tab.setItem('recall:user:a:draft:teste','{}')
  tab.setItem('recall:guest:marks','{}')
  restoreDevice('a',archive,store)
  restoreDevice('a',archive,store)
  assert.deepEqual(exportDevice('a',store),archive)
  assert.deepEqual(exportDevice('ab',store),{marks:{},decks:{},organizer:null})
  eraseDevice('a',[store,tab])
  assert.equal(tab.length,1)
  assert.equal(store.length,2)
  assert.equal(tab.getItem('recall:guest:marks'),'{}')
  assert.equal(store.getItem('recall:user:ab:marks'),'{}')
})

test('importar preserva o foco em andamento, etiquetas e progresso mais recentes',()=>{
  const store=memory()
  restoreDevice('a',archive,store)
  const running={...archive.organizer,clock:{minutes:25,remaining:1500,end:Date.now()+300000}}
  store.setItem('recall:user:a:organizer-v1',JSON.stringify(running))
  restoreDevice('a',{...archive,marks:{c1:{star:false,tags:['outra']}},decks:{[deck]:{0:{step:2,due:567}}}},store)
  const data=exportDevice('a',store)
  assert.deepEqual(data.marks,archive.marks)
  assert.deepEqual(data.decks,archive.decks)
  assert.equal(data.organizer?.clock.end,0)
  assert.ok(data.organizer!.clock.remaining<=300)
  assert.equal(JSON.parse(store.getItem('recall:user:a:organizer-v1')!).clock.end,running.clock.end)
})

test('valida chaves, datas e tarefas antes de importar e desfaz gravações se faltar espaço',()=>{
  const store=memory()
  for (const change of [
    {marks:JSON.parse('{"__proto__":{"star":true,"tags":[]}}')},
    {decks:{'organizer-v1':{}}},
    {decks:{[deck]:{0:{step:99,due:1}}}},
    {organizer:{...archive.organizer,meetings:[{...meeting,date:'2027-02-29'}]}},
    {organizer:{...archive.organizer,active:['{}']}}
  ]) assert.throws(()=>validateDevice({...archive,...change}))
  const put=store.setItem
  store.setItem=(key,value)=>{if (key.includes('deck:')) throw new Error('quota'); put(key,value)}
  assert.throws(()=>restoreDevice('a',archive,store),/espaço/)
  assert.equal(store.length,0)
})

test('conexões, filtros e lixeira são restaurados uma vez e isolados por conta',()=>{
  const store=memory()
  const updated={...archive,shelf:{c1:'trash'},links:[{a:'c1',b:'c2',reason:'Pauta'}],filters:[{name:'Ensaio',query:'áudio'}]}
  restoreDevice('a',updated,store)
  restoreDevice('a',updated,store)
  assert.deepEqual(exportDevice('a',store),updated)
  assert.equal(exportDevice('b',store).links,undefined)
  assert.throws(()=>validateDevice({...archive,links:[{a:'../',b:'b',reason:'Inválido'}]}))
})

test('histórico local mantém a cópia atual, isola UIDs e rejeita relações inválidas',()=>{
  const store=memory()
  const book={schema:1,original:'Revisão',chats:[],notes:{},reports:[]}
  restoreDevice('a',{...archive,books:{doc:book}},store)
  restoreDevice('a',{...archive,books:{doc:{...book,original:'Anterior'}}},store)
  assert.equal(exportDevice('a',store).books?.doc.original,'Revisão')
  assert.equal(exportDevice('ab',store).books,undefined)
  for(const patch of [{map:[{id:'root',x:0,y:0,label:'T',parent:'root'}],mapSource:'[]'},{reports:[{}]},{chats:[{name:'A',turns:[null]}]}])
    assert.throws(()=>restoreDevice('a',{...archive,books:{doc:{...book,...patch}}},store))
  eraseDevice('a',[store])
  assert.equal(store.length,0)
})
