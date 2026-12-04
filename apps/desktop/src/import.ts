import type { SegmentInput } from './types.ts'

const MAX_BYTES = 4_000_000
const MAX_SEGMENTS = 4000
const timestamp = /^(?:(\d{1,3}):)?(\d{2}):(\d{2})[.,](\d{3})$/

function milliseconds(value: string): number {
  const match = value.match(timestamp)
  if (!match || Number(match[2]) > 59 || Number(match[3]) > 59) throw new Error('Horário inválido na legenda.')
  return ((Number(match[1] ?? 0) * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000 + Number(match[4])
}

function parseCaptions(text: string, vtt: boolean): SegmentInput[] {
  const blocks = text.trim().split(/\n[ \t]*\n/)
  if (vtt) {
    if (!/^WEBVTT(?:[ \t]|$)/m.test(blocks[0]?.split('\n')[0] ?? '')) throw new Error('Cabeçalho WEBVTT ausente.')
    blocks.shift()
  }
  return blocks.filter(block => !vtt || !/^(NOTE(?:\s|$)|STYLE\s|REGION\s)/.test(block)).map((block, index) => {
    const lines = block.split('\n')
    const rangeIndex = lines[0].includes('-->') ? 0 : 1
    const range = lines[rangeIndex]?.match(/^(\S+)\s+-->\s+(\S+)(?:\s+.*)?$/)
    if (!range) throw new Error(`Horário ausente no bloco ${index + 1}.`)
    const start_ms = milliseconds(range[1])
    const end_ms = milliseconds(range[2])
    if (end_ms < start_ms) throw new Error(`Intervalo invertido no bloco ${index + 1}.`)
    const payload = lines.slice(rangeIndex + 1).join('\n')
    const voice = vtt ? payload.match(/^<v ([^>]+)>([\s\S]*?)(?:<\/v>)?$/i) : null
    return { text: voice?.[2] ?? payload, speaker: voice?.[1] ?? '', start_ms, end_ms }
  })
}

function parseJson(text: string): SegmentInput[] {
  const input: unknown = JSON.parse(text)
  if (!Array.isArray(input)) throw new Error('O JSON deve ser uma lista de trechos.')
  return input.map((entry: unknown, index): SegmentInput => {
    if (!entry || typeof entry !== 'object') throw new Error(`Trecho inválido na posição ${index + 1}.`)
    const item = entry as Record<string, unknown>
    if (typeof item.text !== 'string' || (item.speaker !== undefined && typeof item.speaker !== 'string')) {
      throw new Error(`Texto ou participante inválido na posição ${index + 1}.`)
    }
    const date = (value: unknown) => {
      if (value == null) return null
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > 604_800_000) {
        throw new Error(`Horário inválido na posição ${index + 1}.`)
      }
      return value
    }
    const start_ms = date(item.start_ms)
    const end_ms = date(item.end_ms)
    if (end_ms !== null && end_ms < (start_ms ?? 0)) throw new Error(`Intervalo invertido na posição ${index + 1}.`)
    return { text: item.text, speaker: (item.speaker as string | undefined) ?? '', start_ms, end_ms }
  })
}

export function parseTranscript(input: string, filename = 'texto.txt'): SegmentInput[] {
  const encoder = new TextEncoder()
  if (encoder.encode(input).length > MAX_BYTES) throw new Error('A transcrição excede 4 MB.')
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const extension = filename.toLowerCase().split('.').at(-1)
  let segments: SegmentInput[]
  switch (extension) {
    case 'srt': segments = parseCaptions(text, false); break
    case 'vtt': segments = parseCaptions(text, true); break
    case 'json': segments = parseJson(text); break
    case 'md':
    case 'txt': segments = text.trim() ? text.trim().split(/\n[ \t]*\n+/).map(text => ({ text })) : []; break
    default: throw new Error('Selecione um arquivo TXT, Markdown, SRT, VTT ou JSON.')
  }
  if (segments.length > MAX_SEGMENTS || segments.some(segment =>
    !segment.text.trim() || segment.text.includes('\0') || encoder.encode(segment.text).length > 24_000
    || (segment.speaker ? encoder.encode(segment.speaker).length > 160 || segment.speaker.includes('\0') : false))) {
    throw new Error('A transcrição contém trechos vazios, inválidos ou acima do limite.')
  }
  return segments
}

export async function readTranscript(file: File): Promise<SegmentInput[]> {
  if (file.size > MAX_BYTES) throw new Error('A transcrição excede 4 MB.')
  const content = await file.arrayBuffer()
  const bytes = new Uint8Array(content)
  const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le'
    : bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8'
  let text: string
  try { text = new TextDecoder(encoding, { fatal: true }).decode(content) }
  catch { throw new Error('Codificação inválida. Salve o arquivo em UTF-8 ou UTF-16 com BOM.') }
  return parseTranscript(text, file.name)
}
