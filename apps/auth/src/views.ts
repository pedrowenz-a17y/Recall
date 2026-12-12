import { Clock3, List, Network, ListChecks, Layers, FileOutput, Files, WandSparkles,Waypoints } from 'lucide-react'

export const tools = [
  { key: 'summary', label: 'Resumo', Icon: List },
  { key: 'reports', label: 'Relatórios', Icon: Files },
  { key: 'skills', label: 'Skills', Icon: WandSparkles },
  { key: 'links', label: 'Conexões', Icon: Waypoints },
  { key: 'map', label: 'Mapa mental', Icon: Network },
  { key: 'timeline', label: 'Linha do tempo', Icon: Clock3 },
  { key: 'plan', label: 'Tarefas', Icon: ListChecks },
  { key: 'study', label: 'Estudar', Icon: Layers },
  { key: 'report', label: 'Documentos', Icon: FileOutput },
] as const
export type View = 'text' | typeof tools[number]['key']
