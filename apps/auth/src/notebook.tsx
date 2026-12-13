import {createContext,useContext,useState,useRef,useEffect,type ReactNode} from 'react'
import {validBook,type Book} from './book-schema'
import {read,storage} from './personal'
import {downloadFile} from './plan'
export type {Reference,Turn,Chat,DocumentVersion,MapItem,Book} from './book-schema'
export function blank(original:string):Book{return {schema:1,original,notes:{},chats:[],reports:[]}}
export function existing(scope:string,id:string):Book|undefined{
  const book=read(scope,'studio-v1:'+id)
  if(validBook(book))return book
}
export function storeBook(scope:string,id:string,book:Book){
  const key='recall:'+scope+':studio-v1:'+id
  const store=storage(scope)
  const before=store.getItem(key)
  if(!validBook(book)||before!==null&&!validBook(JSON.parse(before)))throw Error('Histórico incompatível.')
  store.setItem(key,JSON.stringify(book))
}
const context=createContext<{book:Book;patch:(value:Partial<Book>)=>void;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean}|null>(null)
export const useBook=()=>useContext(context)!
export function Notebook({scope,id,text,initial,children,holder,change}:{scope:string;id?:string;text:string;initial?:string;children:ReactNode;holder:{current:Book|undefined};change:(v:string)=>void}){
  const [book,set]=useState(()=>id&&existing(scope,id)||blank(initial??text))
  const [notice,notify]=useState('')
  const [undo,back]=useState<string[]>([]),[redo,forward]=useState<string[]>([])
  const previous=useRef(text)
  const replay=useRef(false)
  useEffect(()=>{
    if(previous.current===text)return
    const before=previous.current
    if(!replay.current){back(a=>[...a.slice(-19),before]);forward([])}
    previous.current=text;replay.current=false
  },[text])
  useEffect(()=>{holder.current=book;return ()=>{holder.current=undefined}},[book,holder])
  function patch(value:Partial<Book>){
    const next={...holder.current??book,...value}
    holder.current=next
    set(next)
    if(!id||!scope)return
    try{storeBook(scope,id,next);notify('')}
    catch{notify('Não foi possível gravar o histórico local. Exporte antes de fechar.')}
  }
  const step=(reverse:boolean)=>{
    const from=reverse?redo:undo
    if(!from.length)return
    replay.current=true
    ;(reverse?back:forward)(a=>[...a,text])
    ;(reverse?forward:back)(from.slice(0,-1))
    change(from.at(-1)!)
  }
  return <context.Provider value={{book,patch,canUndo:!!undo.length,canRedo:!!redo.length,undo:()=>step(false),redo:()=>step(true)}}>
    {notice&&<p role="alert">{notice} <button className="secondary" type="button" onClick={()=>downloadFile('Recall - histórico',JSON.stringify(book),'txt')}>Exportar histórico</button></p>}{children}
  </context.Provider>
}
