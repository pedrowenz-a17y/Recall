import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Status } from './types'
import type { Transcript } from '../../auth/src/conversations'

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
  return typeof error === 'string' ? error : error instanceof Error ? error.message : 'Não foi possível concluir a operação.'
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


export type FirebaseMethod = 'google' | 'apple' | 'email' | 'register' | 'anonymous'

export async function firebaseEnabled(): Promise<{ enabled: boolean; needsPassword: boolean }> {
  return isTauri() ? invoke('firebase_enabled') : { enabled: false, needsPassword: true }
}

export async function openWithFirebase(method: FirebaseMethod, password: string | null, create: boolean): Promise<Status> {
  return invoke<Status>('firebase_open', { method, password, create })
}

export async function openFirebaseWeb(method?: 'google' | 'apple' | 'email' | 'register' | 'reset'): Promise<void> {
  await invoke('firebase_web', { method })
}

export async function recoverFirebasePassword(): Promise<void> {
  return invoke('firebase_recover')
}

export async function listCloudConversations(): Promise<(Transcript & { id: string; updateTime: string })[]> {
  return invoke('firebase_cloud_list')
}

type CloudChange = ({ action: 'create' } & Transcript)
  | ({ action: 'update'; id: string; updateTime: string } & Transcript)
  | { action: 'delete'; id: string; updateTime: string }

export async function writeCloudConversation(change: CloudChange): Promise<void> {
  await invoke('firebase_cloud_write', { change })
}
