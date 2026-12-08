import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Status } from './types'

export async function call<T>(op: string, args: Record<string, unknown> = {}): Promise<T> {
  const request = { ...args, op }
  try {
    if (isTauri()) return await invoke<T>('call', { request })
    const response = await fetch('/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      cache: 'no-store',
    })
    const body = await response.json()
    if (!response.ok) throw new Error(body?.error ?? 'Não foi possível acessar o núcleo local.')
    return body as T
  } catch (error) {
    if (typeof error === 'string') throw new Error(error)
    if (error instanceof SyntaxError || error instanceof TypeError) {
      throw new Error('Núcleo local indisponível. Inicie o servidor do Recall e tente novamente.')
    }
    throw error
  }
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.'
}

export async function bundledChromeExtension(): Promise<string | null> {
  return isTauri() ? invoke<string | null>('bundled_chrome_extension') : null
}

export async function openAudioPanel(): Promise<boolean> {
  if (!isTauri()) return false
  await invoke('open_audio_panel')
  return true
}

export async function openExtensionsPage() {
  await invoke('open_extensions_page')
}


export type FirebaseMethod = 'google' | 'apple' | 'email' | 'register'

export async function firebaseEnabled(): Promise<boolean> {
  return isTauri() && await invoke<boolean>('firebase_enabled')
}

export async function openWithFirebase(method: FirebaseMethod, password: string, create: boolean): Promise<Status> {
  return invoke<Status>('firebase_open', { method, password, create })
}
