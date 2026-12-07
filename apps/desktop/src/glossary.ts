// Match a literal term between whole words, including accented letters.
export function suggestSpelling(text: string, heard: string, preferred: string): string | undefined {
  if (!heard) return
  const literal = heard.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])' + literal + '(?![\\p{L}\\p{M}\\p{N}_])', 'giu')
  const result = text.replace(pattern, () => preferred)
  return result === text ? undefined : result
}
