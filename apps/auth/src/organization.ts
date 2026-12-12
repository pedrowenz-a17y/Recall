export type Meeting = { id:string; title:string; date:string; time:string; minutes:number }
export type FolderItem = {id:string; title:string;parent?:string}
export type Session = {date:string;minutes:number}
export type Clock = {minutes:number; remaining:number; end:number}
export type OrganizerData = {
  meetings:Meeting[]
  folders:FolderItem[]
  assignments:Record<string,string>
  active:string[]
  sessions:Session[]
  clock:Clock
}
