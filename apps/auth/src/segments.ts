export type Segment={key:string;line:string;offset:number;index:number;stamp:string;start?:number;end?:number;speaker:string;body:string}
export type Annotation={label?:string;note?:string;chapter?:string}
const tag=/^\s*\[?(\d{1,5}:\d\d(?::\d\d)?(?:[.,]\d{1,3})?)(?:–([\d:.,]+))?\]?\s*/
function time(value?:string){
  if(!value||!/^\d{1,5}:[0-5]\d(?::[0-5]\d)?(?:[.,]\d{1,3})?$/.test(value))return
  return Math.round(value.replace(',','.').split(':').reduce((sum,n)=>60*sum+Number(n),0)*1000)
}
export function segments(text:string):Segment[]{
  const seen=new Map<string,number>()
  let offset=0
  return text.split('\n').map((line,index)=>{
    const match=line.match(tag)
    const raw=line.replace(tag,'')
    const who=raw.match(/^([\p{L} .'-]{2,45}):\s+/u)
    const start=time(match?.[1]),end=time(match?.[2])
    // Untimed notes follow exact lines, never silently jump to another row.
    const anchor=start===undefined?'line:'+line:'ms:'+start
    const n=seen.get(anchor)??0
    seen.set(anchor,n+1)
    const segment={line,index,offset,key:anchor+'#'+n,stamp:match?.[1]||'',start,end,
      speaker:who?.[1]||'',body:raw.slice(who?.[0].length||0)}
    offset+=line.length+1
    return segment
  }).filter(s=>s.line.trim())
}
export function displayTime(ms:number){
  const n=Math.floor(ms/1000)
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
export function captions(rows:Segment[],vtt:boolean){
  if(!rows.length||rows.some((s,i)=>s.start===undefined||s.end===undefined||s.end<=s.start||!s.body.trim()||i>0&&s.start<rows[i-1].start!))return
  const at=(ms:number)=>String(Math.floor(ms/3600000)).padStart(2,'0')+':'+displayTime(ms%3600000).replace('.',vtt?'.':',')
  return (vtt?'WEBVTT\n\n':'')+rows.map((s,i)=>(i+1)+'\n'+at(s.start!)+' --> '+at(s.end!)+'\n'+s.line.replace(tag,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')).join('\n\n')+'\n'
}
export function chapters(rows:Segment[],notes:Record<string,Annotation>){
  const manual=rows.filter(r=>notes[r.key]?.chapter)
  const list=manual.length?manual:rows.filter((_,i)=>i%12===0)
  return list.map((row,i)=>({row,name:notes[row.key]?.chapter||row.body.slice(0,55),until:list[i+1]?.offset,manual:!!manual.length}))
}
