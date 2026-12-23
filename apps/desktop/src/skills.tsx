import { desktopGuides } from './desktop-tours'
import { ArrowLeft, ArrowRight, Download, FileUp, Plus, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { call, errorText } from './api'
import type { Skill, Tab } from './types'
import { Modal } from './ui'

type Editable = Pick<Skill, 'name' | 'description' | 'version' | 'instructions' | 'enabled'> & { id?: string }
const blank: Editable = { name: '', description: '', version: '1.0.0', instructions: '', enabled: true }
const actions: Record<Skill['action'], Tab> = { assistant: 'assistant', summary: 'summary', map: 'map' }

export function readSkill(input: string): Editable {
  const matched = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').match(/^---\n([\s\S]+?)\n---\n([\s\S]+)$/)
  if (!matched) throw new Error('O arquivo precisa ter metadados entre linhas --- e instruções no corpo.')
  const metadata = new Map<string, string>()
  for (const line of matched[1].split('\n')) {
    const field = line.match(/^(name|description|version):\s*(.+)$/)
    if (!field || metadata.has(field[1])) throw new Error('O cabeçalho aceita apenas name, description e version, sem repetições.')
    metadata.set(field[1], field[2])
  }
  if (metadata.size !== 3) throw new Error('Informe name, description e version.')
  return { name: metadata.get('name')!, description: metadata.get('description')!, version: metadata.get('version')!, instructions: matched[2].trim(), enabled: true }
}

export function SkillLibrary({ skills, onClose, onChanged, onUse }: {
  skills: Skill[]; onClose: () => void; onChanged: () => void; onUse?: (tab: Tab, skill: string) => void
}) {
  const [query, setQuery] = useState('')
  const [view, setView] = useState<Editable>()
  const [selected, setSelected] = useState<Skill>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const match = skills.filter(skill => `${skill.name} ${skill.description}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  function update<Key extends keyof Editable>(key: Key, value: Editable[Key]) {
    setView(current => current && ({ ...current, [key]: value }))
  }
  function edit(skill?: Skill, duplicate = false) {
    setError(''); setSelected(undefined)
    if (!skill) { setView(blank); return }
    const { id, name, description, version, instructions, enabled } = skill
    setView({ id: duplicate ? undefined : id, name: duplicate ? `${name} (cópia)` : name, description, version, instructions, enabled })
  }
  function exportSkill(skill: Skill) {
    const oneLine = (value: string) => value.replace(/[\r\n]+/g, ' ')
    const file = `---\nname: ${oneLine(skill.name)}\ndescription: ${oneLine(skill.description)}\nversion: ${skill.version}\n---\n${skill.instructions}\n`
    const url = URL.createObjectURL(new Blob([file], { type: 'text/markdown' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'SKILL.md'; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 3000)
  }
  return <Modal guide={view ? desktopGuides.skillEdit : selected ? desktopGuides.skillDetails : desktopGuides.skills} title={view ? (view.id ? 'Editar Skill' : 'Nova Skill') : selected?.name ?? 'Biblioteca de Skills'} onClose={() => { if (!busy) onClose() }}>
    {view ? <form className="dialog-body stack" onSubmit={async event => {
      event.preventDefault(); setError(''); setBusy(true)
      try { await call('save_skill', { skill: view }); onChanged(); setView(undefined) }
      catch (error) { setError(errorText(error)) }
      finally { setBusy(false) }
    }}>
      <p className="callout"><ShieldCheck size={16} /> Acesso aos trechos recuperados de uma conversa, apenas durante a execução.</p>
      <label>Nome<input required value={view.name} maxLength={60} onChange={event => update('name', event.target.value)} /></label>
      <label>Descrição<input required value={view.description} maxLength={260} onChange={event => update('description', event.target.value)} /></label>
      <label>Versão<input required value={view.version} pattern="[0-9]+\.[0-9]+\.[0-9]+" onChange={event => update('version', event.target.value)} /></label>
      <label>Instruções<textarea data-tour="skill-prompt" required rows={6} maxLength={3500} value={view.instructions} onChange={event => update('instructions', event.target.value)} /></label>
      <label data-tour="skill-toggle" className="check-label"><input type="checkbox" checked={view.enabled} onChange={event => update('enabled', event.target.checked)} /> Skill ativa</label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" type="button" disabled={busy} onClick={() => { setView(undefined); setError('') }}>Voltar</button>
        <button className="button primary" disabled={busy}>Salvar Skill</button></div>
    </form> : selected ? <div className="dialog-body stack">
      <p>{selected.description}</p>
      <p className="callout"><ShieldCheck size={16} /> Permissão de leitura restrita à conversa atual.</p>
      <details className="review-details"><summary data-tour="skill-instructions">Instruções</summary><p className="skill-instructions">{selected.instructions}</p></details>
      <small className="muted">{selected.native ? 'Nativa' : 'Personalizada'} · v{selected.version} · {selected.enabled ? 'Ativa' : 'Desativada'}</small>
      <div className="dialog-actions">
        <button className="button secondary small" onClick={() => setSelected(undefined)}><ArrowLeft size={14} /> Voltar</button>
        <button className="button secondary small" onClick={() => exportSkill(selected)}><Download size={14} /> Exportar</button>
        <button data-tour="skill-copy" className="button secondary small" onClick={() => edit(selected, true)}>Duplicar</button>
        {!selected.native && <button className="button secondary small" onClick={() => edit(selected)}>Editar</button>}
        {selected.enabled && onUse && <button className="button primary small" onClick={() => onUse(actions[selected.action], selected.id)}>Usar nesta conversa</button>}
      </div>
    </div> : <div className="dialog-body stack">
      <div className="transcript-tools"><label className="find"><Search size={15} /><input data-tour="skill-find" value={query} aria-label="Buscar Skills" placeholder="Buscar Skills" onChange={e => setQuery(e.target.value)} /></label>
        <button data-tour="skill-add" className="button primary small" onClick={() => edit()}><Plus size={15} /> Nova Skill</button></div>
      {match.map(skill => <button className="skill-row" key={skill.id} onClick={() => setSelected(skill)}>
        <span className="quick-icon"><Sparkles size={17} /></span>
        <span><strong>{skill.name}</strong><small>{skill.description}</small></span>
        <ArrowRight size={16} /></button>)}
      {!match.length && <p className="muted">Nenhuma Skill encontrada.</p>}
      <label data-tour="skill-import" className="skill-upload"><FileUp size={16} /> Importar SKILL.md
        <input type="file" accept=".md" onChange={async event => {
          const file = event.target.files?.[0]
          if (!file) return
          setError('')
          try {
            if (file.size > 10_000) throw new Error('Arquivo de Skill acima de 10 KB.')
            setView(readSkill(await file.text()))
          } catch (error) { setError(errorText(error)) }
        }} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>}
  </Modal>
}
