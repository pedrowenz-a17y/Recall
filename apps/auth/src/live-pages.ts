// Keep every requested page live. Rebuild only the pages after a moved cursor.
export function livePages<T>(size:number,
  listen:(after:T|undefined,limit:number,receive:(rows:T[],stable:boolean)=>void,fail:()=>void)=>()=>void,
  equal:(a:T,b:T)=>boolean, publish:(rows:T[],more:boolean,busy:boolean)=>void) {
  type Page={rows:T[];stop:()=>void;ready:boolean;more:boolean}
  const pages:Page[]=[]
  let wanted=1
  function trim(index:number) {
    for (const page of pages.splice(index)) page.stop()
  }
  function emit() {
    const last=pages.at(-1)
    publish(pages.flatMap(p=>p.rows),!!last?.more || pages.length>1 && !last?.ready, !!last && !last.ready && pages.length>1)
  }
  function attach(after?:T) {
    const index=pages.length
    const page:Page={rows:[],stop:()=>{},ready:false,more:false}
    pages.push(page)
    page.stop=listen(after,size+1,(rows,stable)=>{
      if (pages[index]!==page) return
      // Cache snapshots can have holes before the server fills a range.
      if (!stable && (index>0 || page.ready)) return
      const previous=page.rows.at(-1)
      page.rows=rows.slice(0,size)
      page.ready=stable
      page.more=rows.length>size
      const cursor=page.rows.at(-1)
      if (stable) {
        if (!cursor || !page.more || !previous || !equal(previous,cursor)) trim(index+1)
        if (page.more && cursor && index+1<wanted && !pages[index+1]) attach(cursor)
        if (!page.more) wanted=index+1
      }
      emit()
    },()=>{
      if (pages[index]!==page) return
      trim(index)
      wanted=Math.max(index,1)
      if (index) emit()
    })
  }
  attach()
  return {
    more(){
      const last=pages.at(-1)
      if (!last?.ready || !last.more) return
      wanted=pages.length+1
      attach(last.rows.at(-1))
      emit()
    },
    stop(){trim(0)}
  }
}
