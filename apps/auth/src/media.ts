import { readAudio } from './live-audio'

export type Media = { blob:Blob; peaks:number[] }
const rate=16000
const block=rate*24
// Keep every sample. Prefer a quiet 80 ms boundary near the end of a window.
export function boundary(pcm:Float32Array){
  let best=pcm.length, min=.012
  for(let end=pcm.length;end>=rate*20;end-=320){
    let energy=0
    for(let j=end-1280;j<end;j++)energy+=pcm[j]*pcm[j]
    const rms=Math.sqrt(energy/1280)
    if(rms<min){min=rms;best=end}
  }
  return best
}

// Keep just one recognition window in flight. No video frames are decoded.
export async function* frames(file:File):AsyncGenerator<{samples:Float32Array;start:number}>{
  let emitted=false
  if('AudioDecoder' in window){
    const {Input,BlobSource,ALL_FORMATS,AudioBufferSink}=await import('mediabunny')
    const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS})
    try{
      const track=await input.getPrimaryAudioTrack()
      if(!track||!(await track.canDecode()))throw Error('Faixa de áudio incompatível.')
      let offset=0, next=0, start=0, data=new Float32Array(block)
      for await(const {buffer,timestamp} of new AudioBufferSink(track).buffers()){
        const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i))
        const begin=Math.round(timestamp*rate),end=Math.round((timestamp+buffer.duration)*rate)
        if(Math.abs(begin-next)>rate/5){
          if(offset){emitted=true;yield {samples:data.slice(0,offset),start}}
          offset=0;next=begin;data=new Float32Array(block)
        }
        while(next<end){
          if(!offset)start=Math.max(0,Math.round(next/16))
          const i=Math.min(buffer.length-1,Math.max(0,Math.floor((next/rate-timestamp)*buffer.sampleRate)))
          let sum=0
          for(const ch of channels)sum+=ch[i]
          data[offset++]=sum/channels.length
          next++
          if(offset===block){
            const cut=boundary(data)
            emitted=true;yield {samples:data.slice(0,cut),start}
            offset=block-cut
            const remainder=data.subarray(cut)
            data=new Float32Array(block);data.set(remainder)
            start+=cut/16
          }
        }
      }
      if(offset){emitted=true;yield {samples:data.slice(0,offset),start}}
      if(emitted)return
    }catch(error){if(emitted)throw error}
    finally{input.dispose()}
  }
  const mono=await readAudio(file)
  for(let i=0;i<mono.length;){
    const slice=mono.subarray(i,i+block)
    const length=slice.length===block?boundary(slice):slice.length
    yield {samples:slice.slice(0,length),start:i/16}
    i+=length
  }
}

export function peaksOf(samples:Float32Array){
  const values:number[]=[]
  for(let i=0;i<samples.length;i+=1600){
    let peak=0
    for(let j=i;j<Math.min(samples.length,i+1600);j++)peak=Math.max(peak,Math.abs(samples[j]))
    values.push(peak)
  }
  return values
}

export class PlaybackCopy{
  chunks:BlobPart[]=[]
  peaks:number[]=[]
  length=0
  append(inputs:Float32Array[]){
    if(this.length>rate*1800)return
    const mix=Float32Array.from(inputs[0],(v,i)=>inputs.length===2?(v+inputs[1][i])/2:v)
    this.length+=mix.length
    if(this.length>rate*1800){this.chunks=[];return}
    this.peaks.push(...peaksOf(mix))
    this.chunks.push(Int16Array.from(mix,v=>Math.max(-1,Math.min(1,v))*32767).buffer)
  }
  finish():Media|undefined{
    if(!this.chunks.length)return
    const head=new DataView(new ArrayBuffer(44))
    const str=(i:number,s:string)=>[...s].forEach((c,k)=>head.setUint8(i+k,c.charCodeAt(0)))
    str(0,'RIFF');head.setUint32(4,36+this.length*2,true);str(8,'WAVEfmt ')
    head.setUint32(16,16,true);head.setUint16(20,1,true);head.setUint16(22,1,true)
    head.setUint32(24,rate,true);head.setUint32(28,rate*2,true);head.setUint16(32,2,true)
    head.setUint16(34,16,true);str(36,'data');head.setUint32(40,this.length*2,true)
    return {blob:new Blob([head.buffer,...this.chunks],{type:'audio/wav'}),peaks:this.peaks}
  }
}

// This store never participates in account sync. Only explicit user action can write a copy.
export function deviceMedia(scope:string,id:string,write?:Media|null){
  return new Promise<Media|undefined>((resolve,reject)=>{
    const req=indexedDB.open('recall-playback',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('copies')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      const tx=db.transaction('copies',write===undefined?'readonly':'readwrite')
      const store=tx.objectStore('copies'),key=[scope,id]
      const action=write?store.put(write,key):write===null?
        store.delete(id?key:IDBKeyRange.bound([scope],[scope,[]])):store.get(key)
      tx.oncomplete=()=>{db.close();resolve(write===undefined?action.result:undefined)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
