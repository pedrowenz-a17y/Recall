export type Task = { label: string; owner: string; due: string; done: boolean }
export const maxTasks = 80

// Keep the existing text-only account, backup and desktop formats interoperable.
// Recognize only our exact, round-trippable Markdown suffix.
const divider = '\n\n## Tarefas · Recall\n'
export function validDate(value: string) {
  if (!value) return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(+date) && date.toISOString().slice(0,10) === value
}
export function validTask(t: Task) {
  return !!t.label.trim() && t.label.length <= 500 && t.owner.length <= 64 &&
    !/[|\r\n]/.test(t.owner) && !/[\r\n]/.test(t.label) && validDate(t.due)
}
export function taskLine(t: Task) {
  return '- [' + (t.done ? 'x' : ' ') + '] ' + t.due + ' | ' + t.owner.trim() + ' | ' + t.label.trim()
}
export function withPlan(text: string, tasks: Task[]) {
  return text + (tasks.length ? divider + tasks.map(taskLine).join('\n') : '')
}
export function separatePlan(text: string) {
  const fallback = { text, tasks: [] as Task[] }
  const at = text.lastIndexOf(divider)
  if (at < 1) return fallback
  const lines = text.slice(at + divider.length).split('\n')
  if (lines.length > maxTasks) return fallback
  const tasks: Task[] = []
  for (const line of lines) {
    const match = line.match(/^- \[([ x])\] ([\d-]*) \| ([^|]*) \| (.+)$/)
    if (!match) return fallback
    const task = { done: match[1] === 'x', due: match[2], owner: match[3], label: match[4] }
    if (!validTask(task) || taskLine(task) !== line) return fallback
    tasks.push(task)
  }
  return { text: text.slice(0,at), tasks }
}

function escapeField(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[;,]/g, ch => '\\' + ch)
}
function fold(line: string) {
  const encoder = new TextEncoder()
  let bytes = 0, result = ''
  for (const ch of line) {
    const n = encoder.encode(ch).length
    if (bytes + n > 75) { result += '\r\n '; bytes = 1 }
    result += ch
    bytes += n
  }
  return result
}
export function calendar(title: string, tasks: Task[]) {
  const stamp = new Date().toISOString().slice(0,19).replace(/[-:]/g,'') + 'Z'
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Recall//Tarefas//PT']
  for (const t of tasks) {
    if (t.done || !t.due || !validTask(t)) continue
    lines.push('BEGIN:VEVENT','UID:' + crypto.randomUUID() + '@recall-806ea.web.app','DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + t.due.replace(/-/g,''), 'SUMMARY:' + escapeField(t.label),
      'DESCRIPTION:' + escapeField([title, t.owner].filter(Boolean).join(' · ')), 'TRANSP:TRANSPARENT','END:VEVENT')
  }
  return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n')
}

export function downloadFile(title: string, content: string, ext: 'txt'|'ics'|'md'|'srt'|'vtt'|'json') {
  const link = document.createElement('a')
  const mime = {srt:'application/x-subrip',vtt:'text/vtt',json:'application/json',txt:'text/plain',ics:'text/calendar',md:'text/markdown'}[ext]
  link.href = URL.createObjectURL(new Blob([content], { type: mime + ';charset=utf-8' }))
  link.download = (title.trim().replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,110) || 'Recall') + '.' + ext
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
