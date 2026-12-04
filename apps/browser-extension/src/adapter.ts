export type Caption = { key: string; speaker: string; text: string }

export const meetingCode = (url: string): string | undefined => {
  const parsed = new URL(url)
  if (parsed.origin === 'https://meet.google.com') return parsed.pathname.match(/^\/([a-z]{3}-[a-z]{4}-[a-z]{3})\/?$/)?.[1]
}

const captionLabels = new Set(['captions', 'closed captions', 'legendas', 'legendas ocultas'])

export class GoogleMeetAdapter {
  private keys = new WeakMap<Element, string>()
  private observer?: MutationObserver
  private timer?: number

  constructor(private root: Document) {}

  read(): { available: boolean; captions: Caption[] } {
    const region = Array.from(this.root.querySelectorAll<HTMLElement>('[role="region"][aria-label]')).find(element =>
      !element.hidden && element.getAttribute('aria-hidden') !== 'true'
      && captionLabels.has((element.getAttribute('aria-label') ?? '').trim().toLowerCase()))
    if (!region) return { available: false, captions: [] }
    const candidates = [...region.querySelectorAll<HTMLElement>('[data-caption-segment]')]
    const rows = candidates.length ? candidates : [...region.children].flatMap(child => {
      // A caption row contains a speaker area and a text area inside the caption region.
      if (child.children.length === 1 && child.firstElementChild!.children.length > 1) return [...child.firstElementChild!.children]
      if (child.children.length === 2 && child.firstElementChild?.querySelector('img')) return [child]
      return [...child.children]
    })
    return { available: true, captions: rows.slice(-24).flatMap(row => {
      const labelledText = row.querySelector('[data-caption-text]')
      const text = (labelledText ?? (row.children.length === 2 ? row.lastElementChild : null))?.textContent?.trim()
      if (!text || text.length > 5000) return []
      const speaker = (row.querySelector('[data-caption-speaker]') ?? row.firstElementChild)?.textContent?.trim() ?? ''
      const old = this.keys.get(row)
      const key = old ?? crypto.randomUUID()
      if (!old) this.keys.set(row, key)
      return [{ key, speaker: speaker.slice(0, 75), text }]
    }) }
  }

  observe(callback: () => void) {
    this.stop()
    this.observer = new MutationObserver(() => {
      if (this.timer !== undefined) return
      this.timer = window.setTimeout(() => { this.timer = undefined; callback() }, 210)
    })
    this.observer.observe(this.root.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'aria-hidden'] })
  }

  stop() {
    this.observer?.disconnect()
    if (this.timer !== undefined) window.clearTimeout(this.timer)
    this.timer = undefined
  }
}
