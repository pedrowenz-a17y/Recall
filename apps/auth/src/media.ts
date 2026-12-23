import { readAudio } from './live-audio'
import { speechFilter } from './speech-filter'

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

// Recall WAV backups always have a canonical 44-byte mono PCM header. Read
// them incrementally even on browsers without AudioDecoder, including >64 MB.
async function isRecallWave(file:File){
  if(file.size<=44 || file.size%2!==0)return false
  const head=new DataView(await file.slice(0,44).arrayBuffer())
  const tag=(at:number)=>head.getUint32(at)
  const word=(at:number)=>head.getUint16(at,true)
  const dword=(at:number)=>head.getUint32(at,true)
  return tag(0)===0x52494646 && dword(4)===file.size-8 && tag(8)===0x57415645 &&
    tag(12)===0x666d7420 && dword(16)===16 && word(20)===1 && word(22)===1 &&
    dword(24)===rate && dword(28)===rate*2 && word(32)===2 && word(34)===16 &&
    tag(36)===0x64617461 && dword(40)===file.size-44
}

// Keep just one recognition window in flight. No video frames are decoded.
export async function* frames(file:File):AsyncGenerator<{samples:Float32Array;start:number}>{
  if(await isRecallWave(file)){
    for(let offset=44;offset<file.size;){
      const pcm=new Int16Array(await file.slice(offset,offset+block*2).arrayBuffer())
      const samples=new Float32Array(pcm.length)
      for(let i=0;i<pcm.length;i++)samples[i]=pcm[i]/32768
      const count=pcm.length===block?boundary(samples):pcm.length
      yield {samples:samples.subarray(0,count),start:(offset-44)/32}
      offset+=count*2
    }
    return
  }
  let emitted=false
  if('AudioDecoder' in window){
    const {Input,BlobSource,ALL_FORMATS,AudioBufferSink}=await import('mediabunny')
    const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS})
    try{
      const track=await input.getPrimaryAudioTrack()
      if(!track||!(await track.canDecode()))throw Error('Faixa de áudio incompatível.')
      let offset=0, next=0, start=0, data=new Float32Array(block)
      let sourceRate=0, filter=speechFilter(0)
      for await(const {buffer,timestamp} of new AudioBufferSink(track).buffers()){
        const mono=new Float32Array(buffer.length)
        for(let c=0;c<buffer.numberOfChannels;c++){
          const channel=buffer.getChannelData(c)
          for(let i=0;i<mono.length;i++)mono[i]+=channel[i]/buffer.numberOfChannels
        }
        const begin=Math.round(timestamp*rate),end=Math.round((timestamp+buffer.duration)*rate)
        if(buffer.sampleRate!==sourceRate||Math.abs(begin-next)>1){
          sourceRate=buffer.sampleRate
          filter=speechFilter(sourceRate)
        }
        filter(mono)
        if(Math.abs(begin-next)>rate/5){
          if(offset){emitted=true;yield {samples:data.slice(0,offset),start}}
          offset=0;next=begin;data=new Float32Array(block)
        }
        while(next<end){
          if(!offset)start=Math.max(0,Math.round(next/16))
          const position=Math.min(mono.length-1,Math.max(0,(next/rate-timestamp)*sourceRate))
          const i=Math.floor(position)
          data[offset++]=mono[i]+(position-i)*((mono[i+1]??mono[i])-mono[i])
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
  // Seal four seconds at a time so long sessions do not keep thousands of
  // arrays on the JS heap. These blobs have no persistent storage key.
  private chunks:Blob[]=[]
  private batch:BlobPart[]=[]
  private buffered=0
  private peaks:number[]=[]
  private length=0
  append(inputs:Float32Array[]){
    const mix=new Int16Array(inputs[0].length)
    let peak=0
    for(let i=0;i<mix.length;i++){
      const v=inputs.length===2?(inputs[0][i]+inputs[1][i])/2:inputs[0][i]
      mix[i]=Math.max(-1,Math.min(1,v))*32767
      peak=Math.max(peak,Math.abs(v))
      if(i%1600===1599||i===mix.length-1){this.peaks.push(peak);peak=0}
    }
    this.length+=mix.length
    this.batch.push(mix.buffer)
    this.buffered+=mix.length
    if(this.buffered>=rate*4){
      this.chunks.push(new Blob(this.batch))
      this.batch=[]
      this.buffered=0
    }
  }
  finish():Media|undefined{
    if(!this.length)return
    const head=new DataView(new ArrayBuffer(44))
    const str=(i:number,s:string)=>[...s].forEach((c,k)=>head.setUint8(i+k,c.charCodeAt(0)))
    str(0,'RIFF');head.setUint32(4,36+this.length*2,true);str(8,'WAVEfmt ')
    head.setUint32(16,16,true);head.setUint16(20,1,true);head.setUint16(22,1,true)
    head.setUint32(24,rate,true);head.setUint32(28,rate*2,true);head.setUint16(32,2,true)
    head.setUint16(34,16,true);str(36,'data');head.setUint32(40,this.length*2,true)
    return {blob:new Blob([head.buffer,...this.chunks,...this.batch],{type:'audio/wav'}),peaks:this.peaks.slice()}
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
