import {passages,highlights,type Passage} from './passages.ts'

export const templates=['Geral','Executivo','Detalhado','Reunião','Entrevista','Técnico','Atendimento profissional','Comparativo','Cronológico','Personalizado','Ata de reunião','Por participante','Por assunto']
export const groups=['Síntese','Assuntos','Encaminhamentos','Perguntas','Termos em comum','Trechos','Anexo']
export const presets=[[0,1,2],[0,2],[0,1,2,3,5,6],[0,2,3],[3,5],[1,2,5],[5,3],[4,0,2],[5],[0],[0,2,3,5],[5],[5]]
export type Source={title:string;text:string;updated?:number}
export type Section={name:string;body:string}
export type ReportData={organization?:string;generated?:boolean;title:string;en:boolean;cover:boolean;brand:boolean;theme:number;sources:string[];sections:Section[];review:boolean}
export type Format='docx'|'pdf'|'md'|'txt'
export const formats:Format[]=['docx','pdf','md','txt']
const enGroups=['Highlights','Topics','Follow-up','Questions','Shared terms','Excerpts','Appendix']

export function topics(parts:Passage[]){
  const counts=new Map<string,number>()
  for(const p of parts)for(const term of p.terms)counts.set(term,(counts.get(term)??0)+1)
  return [...counts.keys()].sort((a,b)=>counts.get(b)!-counts.get(a)!)
}

export function assemble(input:Source[],template:number,detail:number,sections:number[],en:boolean){
  const sources=input.map(s=>({...s,parts:passages(s.text)}))
  if(template===8)sources.sort((a,b)=>(a.updated??Infinity)-(b.updated??Infinity))
  const keywords=sources.map(s=>topics(s.parts))
  const common=keywords.slice(1).reduce((prev,next)=>{
    const index=new Set(next)
    return prev.filter(w=>index.has(w))
  },keywords[0]??[])
  const result:Section[]=[]
  for(const index of sections){
    const heading=(en?enGroups:groups)[index]
    if(index===4){
      if(sources.length>1)result.push({name:heading,body:common.slice(0,20).join(' · ')||(en?'No matching terms.':'Sem termos em comum.')})
      continue
    }
    if(index===5&&template>=11){
      const buckets=new Map<string,string[]>()
      const main=topics(sources.flatMap(s=>s.parts)).slice(0,[3,6,12][detail])
      for(const [i,{parts}] of sources.entries()){
        for(const p of parts){
          const who=p.body.match(/^([\p{L} .'-]{2,45}):\s+/u)?.[1]
          const key=template===11?who||(en?'Unidentified':'Sem identificação'):
            main.find(t=>p.terms.includes(t))||(en?'Other':'Outros')
          const rows=buckets.get(key)??[]
          if(rows.length<[2,5,Infinity][detail])rows.push('['+(i+1)+'] '+(p.time?'['+p.time+'] ':'')+p.body)
          buckets.set(key,rows)
        }
      }
      for(const [name,rows] of buckets)result.push({name,body:rows.join('\n')})
      continue
    }
    const lines=sources.map(({parts,text},i)=>{
      const max=[2,5,Infinity][detail]
      const subset=index===0?highlights(parts).slice(0,max).sort((a,b)=>a.start-b.start):
        index===2?parts.filter(p=>p.action):index===3?parts.filter(p=>p.body.endsWith('?')):parts
      const ref='['+(i+1)+'] '
      if(index===6)return ref+text
      if(index===1)return ref+keywords[i].slice(0,[4,8,15][detail]).join(' · ')
      return subset.slice(0,max).map(p=>ref+(p.time?'['+p.time+'] ':'')+p.body).join('\n')
    }).filter(s=>s.trim().length>3)
    if(lines.length)result.push({name:heading,body:lines.join('\n\n')})
  }
  return {sections:result,sources:sources.map(s=>(s.title.trim()||(en?'Untitled':'Sem título'))+(s.updated?' · '+(en?'Updated ':'Atualizada em ')+new Date(s.updated).toLocaleDateString(en?'en-US':'pt-BR'):''))}
}

export const safety=(r:ReportData)=>r.review?(r.en?'Draft for professional review. No clinical assessment.':'Rascunho para revisão profissional. Sem avaliação clínica.'):''
const label=(r:ReportData)=>r.en?'Sources':'Fontes'
const header=(r:ReportData)=>(r.organization?r.organization+'    /    ':'')+(r.brand?'RECALL    /    ':'')+(r.en?'TRANSCRIPT REPORT':'RELATÓRIO DE TRANSCRIÇÃO')
const accent=['202229','164A66','523C2D']
function textFile(r:ReportData,md:boolean){
  const clean=(value:string)=>md?value.replace(/([\\<>\[\]*_#\x60])/g,'\\$1'):value
  const title=(s:string)=>(md?'## ':'')+clean(s)
  const content=[(md?'# ':'')+clean(r.title),clean(r.organization||''),safety(r),title(label(r)),r.sources.map((s,i)=>'['+(i+1)+'] '+clean(s)).join('\n\n'),...r.sections.flatMap(s=>[title(s.name),clean(s.body)])]
  return new Blob([content.filter(Boolean).join('\n\n')],{type:md?'text/markdown;charset=utf-8':'text/plain;charset=utf-8'})
}

async function word(r:ReportData){
  const {Document,Packer,Paragraph,TextRun,Header,Footer,PageNumber,HeadingLevel,Table,TableRow,TableCell,WidthType,ShadingType,PageBreak}=await import('docx')
  const font=r.theme===2?'Times New Roman':'Arial'
  const color=accent[r.theme]
  const para=(text:string,size=22,bold=false)=>new Paragraph({
    ...(bold?{heading:size>36?HeadingLevel.TITLE:HeadingLevel.HEADING_1,keepNext:true}:{}),
    spacing:{before:bold?260:0,after:155,line:310},widowControl:true,
    children:[new TextRun({font,text,size,color:bold?color:'252A30',bold})]
  })
  const widths=[920,8106]
  const table=new Table({width:{size:9026,type:WidthType.DXA},columnWidths:widths,
    margins:{top:100,bottom:80,left:150,right:150},
    rows:[['Nº',label(r)],...r.sources.map((s,i)=>[String(i+1),s])].map((row,i)=>new TableRow({
      cantSplit:true,tableHeader:!i,children:row.map((text,j)=>new TableCell({
        width:{size:widths[j],type:WidthType.DXA},
        shading:{type:ShadingType.CLEAR,fill:i?'F1F4F5':color},
        children:[new Paragraph({children:[new TextRun({font,text,bold:!i,size:20,color:i?'24282A':'FFFFFF'})]})]
      }))
    }))})
  const doc=new Document({title:r.title,creator:'Recall',sections:[{
    properties:{page:{size:{width:11906,height:16838},margin:{left:1440,right:1440,top:1430,bottom:1400}}},
    headers:{default:new Header({children:[para(header(r),17)]})},
    footers:{default:new Footer({children:[new Paragraph({children:[new TextRun({font,size:18,children:[r.en?'Page ':'Página ',PageNumber.CURRENT,' / ',PageNumber.TOTAL_PAGES]})]})]})},
    children:[para(r.title,46,true),...(r.review?[para(safety(r),20)]:[]),...(r.cover?[new Paragraph({children:[new PageBreak()]})]:[]),table,
      ...r.sections.flatMap(s=>[para(s.name,29,true),...s.body.split(/\r?\n/).filter(Boolean).map(t=>para(t))])]
  }]})
  return Packer.toBlob(doc)
}
async function pdf(r:ReportData){
  const {jsPDF}=await import('jspdf')
  const doc=new jsPDF({format:'a4',unit:'pt',compress:true})
  doc.setProperties({title:r.title,author:'Recall'})
  const color='#'+accent[r.theme],family=r.theme===2?'times':'helvetica'
  let y=87
  function page(){doc.addPage();y=87}
  function room(height:number){if(y+height>778)page()}
  function write(text:string,size:number,bold=false){
    doc.setFont(family,bold?'bold':'normal').setFontSize(size).setTextColor(bold?color:'#24282D')
    const lines=doc.splitTextToSize(text,466) as string[]
    if(bold)room(Math.min(3,lines.length)*size*1.4+28)
    for(const line of lines){
      room(size*1.45)
      doc.text(line,64,y);y+=size*1.45
    }
    y+=8
  }
  if(r.cover)y=300
  write(r.title,25,true)
  if(r.review)write(safety(r),11)
  if(r.cover)page()
  function tableHead(){
    doc.setFillColor(color).rect(64,y-14,466,24,'F')
    doc.setTextColor('#FFFFFF').setFont('helvetica','bold').setFontSize(10)
    doc.text('Nº',76,y+2);doc.text(label(r),117,y+2);y+=24
  }
  room(80);tableHead()
  r.sources.forEach((s,i)=>{
    doc.setFont('helvetica','normal').setFontSize(10)
    const lines=doc.splitTextToSize(s,400) as string[]
    const h=lines.length*14+10
    if(y+h>770){page();tableHead()}
    doc.setFillColor(i%2?'#F3F5F7':'#E8EDF0').rect(64,y-14,466,h,'F')
    doc.setTextColor('#24282D').setFont('helvetica','normal').text(String(i+1),76,y+1)
    lines.forEach((line,j)=>doc.text(line,117,y+1+j*14));y+=h
  })
  for(const s of r.sections){
    y+=15;write(s.name,15,true)
    for(const line of s.body.split(/\r?\n/))if(line.trim())write(line,11)
  }
  const total=doc.getNumberOfPages()
  for(let i=1;i<=total;i++){
    doc.setPage(i).setFont('helvetica','bold').setFontSize(9).setTextColor(color)
    doc.text(header(r),64,44)
    doc.setDrawColor('#AAB2B9').line(64,55,530,55).line(64,788,530,788)
    doc.text((r.en?'Page ':'Página ')+i+' / '+total,530,807,{align:'right'})
  }
  return doc.output('blob')
}
export async function renderReport(data:ReportData,format:Format){
  if(!data.title.trim()||!data.sources.length||!data.sections.length||data.sections.some(s=>!s.name.trim()||!s.body.trim()))throw Error('Preencha o título e pelo menos uma seção com conteúdo.')
  if(format==='pdf'&&/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff\u2010-\u2022\u2026\u20ac]/.test(JSON.stringify(data)))throw Error('Há caracteres fora da fonte do PDF. Use Word para preservar o texto.')
  return format==='pdf'?pdf(data):format==='docx'?word(data):textFile(data,format==='md')
}

// The model chooses evidence numbers. Only the app can render references.
export function validatedNarrative(raw:string,limit:number):Section[]{
  const error=new Error('O modelo não trouxe seções com fontes válidas. Revise ou use o modo local.')
  let data:unknown
  try{data=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gi,''))}catch{throw error}
  if(!Array.isArray(data)||!data.length||data.length>32)throw error
  return data.map(v=>{
    if(!v||typeof v.name!=='string'||!v.name.trim()||v.name.length>100||
      typeof v.body!=='string'||!v.body.trim()||v.body.length>10000||/\[(?:R?\d+|[0-9:.,–]+)\]/i.test(v.name+v.body)||
      !Array.isArray(v.refs)||!v.refs.length||v.refs.some((i:unknown)=>typeof i!=='number'||!Number.isInteger(i)||i<1||i>limit))throw error
    return {name:v.name,body:v.body+'\n'+[...new Set(v.refs)].map(i=>'['+i+']').join(' ')}
  })
}
