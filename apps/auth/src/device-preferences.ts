export const speechOptions=[['pt','Português'],['auto','Detectar'],['en','Inglês'],['es','Espanhol']]
export function speechDefault(){
  try{
    const saved=localStorage.getItem('recall:speech:v1')
    if(saved&&speechOptions.some(([key])=>saved===key))return saved
  }catch{}
  return 'pt'
}

export function shortcutsEnabled(){
  try{return localStorage.getItem('recall:shortcuts:v1')!=='off'}catch{return true}
}
