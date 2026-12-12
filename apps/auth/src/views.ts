import { Clock3, List, Network, ListChecks, Layers, FileOutput } from 'lucide-react'

export const tools = [
  { key: 'summary', label: 'Resumo', Icon: List },
  { key: 'map', label: 'Mapa mental', Icon: Network },
  { key: 'timeline', label: 'Linha do tempo', Icon: Clock3 },
  { key: 'plan', label: 'Tarefas', Icon: ListChecks },
  { key: 'study', label: 'Estudar', Icon: Layers },
  { key: 'report', label: 'Documentos', Icon: FileOutput },
] as const
export type View = 'text' | typeof tools[number]['key']
