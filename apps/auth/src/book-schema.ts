import type {Annotation} from './segments'
import type {ReportData} from './reports'
export type Reference={id:string;title:string;start:number;body:string;time:string}
export type Turn={question:string;answer:string;refs:Reference[];engine:string;sourceIds:string[]}
export type Chat={name:string;turns:Turn[]}
export type DocumentVersion={key:string;at:number;data:ReportData;previous?:ReportData;sourceIds:string[]}
export type MapItem={id:string;label:string;x:number;y:number;parent:string}
export type Book={schema:1;original:string;notes:Record<string,Annotation>;chats:Chat[];reports:DocumentVersion[];map?:MapItem[];mapSource?:string}
const text=(s:unknown)=>typeof s==='string'
const flag=(s:unknown)=>typeof s==='boolean'
const list=(values:unknown)=>Array.isArray(values)&&values.every(text)
function report(r:ReportData){
  return !!r&&text(r.title)&&[0,1,2].includes(r.theme)&&list(r.sources)&&
    [r.brand,r.cover,r.en,r.review].every(flag)&&(r.organization===undefined||text(r.organization))&&
    Array.isArray(r.sections)&&r.sections.every(section=>section&&text(section.body)&&text(section.name))
}
export function validBook(raw:unknown):raw is Book{
  const b=raw as Book
  if(!b||b.schema!==1||!text(b.original)||!b.notes||typeof b.notes!=='object'||Array.isArray(b.notes)||
    !Object.values(b.notes).every(n=>n&&typeof n==='object'&&[n.note,n.chapter,n.label].every(s=>s===undefined||text(s)))||
    !Array.isArray(b.chats)||!b.chats.every(c=>c&&text(c.name)&&Array.isArray(c.turns)&&c.turns.every(t=>
      t&&text(t.question)&&text(t.answer)&&text(t.engine)&&list(t.sourceIds)&&Array.isArray(t.refs)&&
      t.refs.every(r=>r&&[r.id,r.title,r.body,r.time].every(text)&&Number.isSafeInteger(r.start)&&r.start>=0)))||
    !Array.isArray(b.reports)||!b.reports.every(r=>r&&text(r.key)&&Number.isSafeInteger(r.at)&&list(r.sourceIds)&&
      report(r.data)&&(!r.previous||report(r.previous))))return false
  if(b.map===undefined)return true
  if(!Array.isArray(b.map)||b.map[0]?.id!=='root'||!text(b.mapSource))return false
  const seen=new Set<string>()
  for(const n of b.map){
    if(!n||typeof n.id!=='string'||!(/^(root|[bd]\d+|m[\da-f-]+)$/.test(n.id))||seen.has(n.id)||
      (n.id==='root'?n.parent!=='':!seen.has(n.parent))||!text(n.label)||
      ![n.x,n.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1000000))return false
    seen.add(n.id)
  }
  return true
}
