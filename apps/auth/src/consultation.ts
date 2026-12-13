import {highlights,passages} from './passages.ts'
import type {Reference,Turn} from './notebook'
export type Material={id:string;title:string;text:string}
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const ignore=new Set('qual quais como sobre quem essa esse para com onde quando tem mais uma que dos das foi sao pelo pela esta esse falado falou falaram disse mencionado menciona conversa resumo resumir principais trechos mostre segundo primeiro explique melhor decidido decisoes tarefas'.split(' '))
export function findSources(input:Material[],question:string,prior?:Turn){
  const query=normalize(question)
  const keys=new Set(query.match(/[a-z0-9]{3,}/g)?.filter(k=>!ignore.has(k)))
  const number=query.match(/\b(primeir|segund|terceir|quart|quint)[oa]/)?.[1]
  if(prior&&number&&!keys.size){
    const ref=prior.refs[['primeir','segund','terceir','quart','quint'].indexOf(number)]
    return ref&&validReference(input,ref)?[ref]:[]
  }
  const summary=/\b(resum|principais|sintese|destaques)/.test(query)
  const action=/\b(decis|decid|tarefa|pendenc|combinad)/.test(query)
  return input.flatMap(({text,id,title})=>{
    const parts=passages(text)
    const ranked=summary?highlights(parts):parts.map(p=>{
      const words=normalize(p.body).match(/[a-z0-9]+/g)??[]
      const score=words.reduce((n,w)=>n+Number(keys.has(w)),0)
      return {p,score:score+(action&&p.action?1:0)}
    }).filter(r=>r.score).sort((a,b)=>b.score-a.score).map(r=>r.p)
    return ranked.slice(0,6).map(({start,body,time})=>({id,title,start,body:body.slice(0,640),time}))
  })
}
export function validReference(input:Material[],ref:Reference){
  const source=input.find(item=>item.id===ref.id)
  return !!source&&ref.start>=0&&ref.body.length>0&&source.text.slice(ref.start,ref.start+ref.body.length)===ref.body
}
export function cited(text:string,refs:Reference[]){
  const ids=new Set([...text.matchAll(/\[R(\d+)\]/g)].map(m=>Number(m[1])-1))
  return refs.filter((_,i)=>ids.has(i))
}
