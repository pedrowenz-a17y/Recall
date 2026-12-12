export type Passage = {
  start: number
  body: string
  time: string
  terms: string[]
  action: boolean
}

const common = new Set('para pelo pela pelos pelas como mais menos muito muita essa esse isso aquele aquela aqui ali hoje ontem depois ainda antes quando sobre entre tudo todos toda todas cada também então porque pois pode vamos fazer feito seria nada nossa nosso seus suas eles elas minha você vocês gente quero queremos estamos está estão temos agora será ficou ter tem terá foram precisa precisamos conforme outro acho caso alguma onde qual quem vez disso assim mesmo disse outra'.split(' '))
const actionWords = /\b(decidimos|decidido|aprovad[oa]s?|aprovamos|prazo|ficou de|ficou combinado|combinamos|responsável|pendente|tarefas?|vamos|precisamos|deverá|deve|agendad[ao]|vou|até (?:dia|sexta|segunda|amanhã))(?!\p{L})/iu
const stamp = /^\[?(\d{1,5}:\d{2}(?::\d{2})?)(?:[.,]\d{3})?(?:–[\d:.,]+)?\]?\s*/

export function passages(text: string) {
  const parts: Passage[] = []
  for (const line of text.matchAll(/[^\r\n]+/g)) {
    const raw = line[0].trimStart()
    const time = raw.match(stamp)?.[1] ?? ''
    const content = raw.replace(stamp, '').replace(/^(?:Computador|Aba|Microfone):\s*/i, '')
    const offset = line.index + line[0].length - content.length
    for (const match of content.matchAll(/[^.!?]+[.!?]*/g)) {
      const body = match[0].trim()
      if (!body) continue
      const terms = body.toLocaleLowerCase('pt-BR').match(/[\p{L}\p{N}]{3,}/gu) ?? []
      parts.push({
        start: offset + match.index + match[0].indexOf(body),
        body, time, action: actionWords.test(body),
        terms: [...new Set(terms.filter(word => !common.has(word) && !/^\d+$/.test(word)))],
      })
    }
  }
  return parts
}

// Balance recurring terms with new information, keeping source offsets for review.
export function highlights(parts: Passage[]) {
  const frequency = new Map<string, number>()
  for (const part of parts) for (const word of part.terms) frequency.set(word, (frequency.get(word) ?? 0) + 1)
  const ranked = parts.map(part => {
    const weight = part.terms.reduce((sum, word) => sum + Math.log1p(frequency.get(word)!), 0)
    return { part, score: weight / Math.sqrt(part.terms.length || 1) + Number(part.action) * 1.8 }
  }).sort((a,b) => b.score - a.score)
  const seen = new Set<string>()
  const selections: Passage[] = []
  for (const {part} of ranked) {
    if (selections.length && !part.terms.some(word => !seen.has(word))) continue
    selections.push(part)
    part.terms.forEach(word => seen.add(word))
    if (selections.length >= 6) break
  }
  return selections
}
