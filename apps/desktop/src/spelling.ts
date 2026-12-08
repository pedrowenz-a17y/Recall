export type SpellingSuggestion = { start: number; word: string; alternatives: string[] }
type Dictionary = { spell: (word: string) => boolean; suggest: (word: string) => string[] }

export function reviewSpelling(text: string, dictionary: Dictionary): SpellingSuggestion[] {
  // Consume addresses, codes and compound words whole so suggestions never replace fragments.
  const tokens = /(?:https?:\/\/|www\.)[^\s]+|[\w.+%-]+@[\w.-]+\.[\p{L}]{2,}|[\p{L}\p{M}\p{N}_]+(?:[-’'][\p{L}\p{M}\p{N}_]+)*/giu
  const cache = new Map<string, string[]>()
  const suggestions: SpellingSuggestion[] = []
  for (const match of text.matchAll(tokens)) {
    const word = match[0]
    const normalized = word.normalize('NFC')
    if (normalized.length < 3 || normalized.length > 40 || !/^\p{L}[\p{Ll}-]+$/u.test(normalized)) continue
    // A capitalized name inside a sentence usually belongs to a participant or a place.
    if (normalized !== normalized.toLocaleLowerCase('pt-BR') && !/(?:^|[.!?\n])\s*$/u.test(text.slice(0, match.index))) continue
    let alternatives = cache.get(normalized)
    if (!alternatives) {
      alternatives = dictionary.spell(normalized) ? [] : dictionary.suggest(normalized).slice(0, 3)
      cache.set(normalized, alternatives)
    }
    if (alternatives.length) suggestions.push({ start: match.index, word, alternatives })
  }
  return suggestions
}
