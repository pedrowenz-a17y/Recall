import assert from 'node:assert/strict'
import { test } from 'node:test'
import { livePages } from '../apps/auth/src/live-pages.ts'

test('só solicita mais páginas sob demanda e reposiciona o cursor quando outra sessão edita a coleção',()=>{
  const listeners:{after?:number;receive:(data:number[],stable:boolean)=>void;fail:()=>void;stopped:boolean}[]=[]
  let data:number[]=[],more=false,busy=false
  const pages=livePages<number>(2,(after,size,receive,fail)=>{
    assert.equal(size,3)
    const listener={after,receive,fail,stopped:false}
    listeners.push(listener)
    return ()=>{listener.stopped=true}
  },(a,b)=>a===b,(rows,hasMore,paging)=>{data=rows;more=hasMore;busy=paging})
  listeners[0].receive([5,4,3],true)
  assert.deepEqual(data,[5,4])
  assert.equal(more,true)
  assert.equal(listeners.length,1)
  pages.more()
  pages.more()
  assert.equal(listeners.length,2)
  assert.equal(listeners[1].after,4)
  listeners[1].receive([],false)
  assert.equal(busy,true)
  listeners[1].receive([3,2],true)
  assert.equal(more,false)
  assert.deepEqual(data,[5,4,3,2])
  listeners[0].receive([6,5,4],true)
  assert.equal(listeners[1].stopped,true)
  assert.equal(listeners[2].after,5)
  listeners[1].receive([3,1],true)
  listeners[2].receive([4,3,2],true)
  assert.deepEqual(data,[6,5,4,3])
  pages.more()
  listeners[3].fail()
  assert.equal(more,true)
  assert.equal(busy,false)
  pages.more()
  listeners[4].receive([2],true)
  assert.deepEqual(data,[6,5,4,3,2])
  pages.stop()
  assert.ok(listeners.every(l=>l.stopped))
})
