import { ArrowUpRight, BookOpen, Headphones, Presentation } from 'lucide-react'
import type { View } from './views'

export const examples = [
  { label:'Reunião', title:'Lançamento do estúdio', view:'summary', icon:Presentation, text:[
    '[00:02] A abertura do estúdio será no dia 18 de maio.',
    '[00:18] Aprovamos a gravação do piloto com duas câmeras.',
    '[00:34] Lara ficou de enviar os convites até sexta.',
    '[00:52] Bruno ficou de testar os microfones.',
    '[01:14] Precisamos revisar o roteiro com a equipe.',
    '[01:38] O primeiro episódio terá uma entrevista ao vivo.',
  ] },
  { label:'Aula', title:'Como a memória funciona', view:'study', icon:BookOpen, text:[
    '[00:00] O hipocampo participa da formação de novas memórias.',
    '[00:18] O sono favorece a consolidação das lembranças.',
    '[00:46] A repetição espaçada intercala sessões de estudo com intervalos crescentes.',
    '[01:20] A recuperação ativa exige lembrar uma informação sem consultar o material.',
    '[02:12] Associar uma ideia a uma imagem facilita a recordação.',
  ] },
  { label:'Entrevista', title:'O som das cidades', view:'map', icon:Headphones, text:[
    '[00:10] O que faz uma cidade soar diferente de outra?',
    '[00:35] Os sinos marcam as horas no centro histórico.',
    '[01:04] As marés mudam a acústica do cais.',
    '[01:46] Na feira, as vozes se misturam ao som das rodas dos carrinhos.',
    '[02:02] A equipe montou um mapa sonoro com os moradores.',
    '[02:18] Cada ponto do mapa guarda um áudio e uma lembrança.',
  ] },
] as const

export function Examples({ open }: { open:(title:string,text:string,view:View) => void }) {
  return <details className="examples">
    <summary>Explorar exemplos</summary>
    <div>{examples.map(({label,title,text,view,icon:Icon},i) =>
      <button key={label} type="button" className="secondary sample" onClick={() => open(title,text.join('\n'),view)}>
        <svg viewBox="0 0 160 140" aria-hidden="true">{Array.from({length:32},(_,j) =>
          <ellipse key={j} cx={80+Math.cos(j/10)*14} cy={70+i*4} rx={32+Math.sin(j/11)*30} ry={60-j}
            transform={'rotate(' + (j*(i+2)+i*33) + ' 80 70)'} />)}</svg>
        <span><Icon size={16}/>{label}</span><strong>{title}</strong><ArrowUpRight size={16}/>
      </button>
    )}</div>
  </details>
}
