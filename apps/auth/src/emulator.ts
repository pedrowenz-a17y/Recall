// Included only by Vite's explicit emulator build. Refuse non-loopback origins.
import { type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
export function connectTestServices(app: FirebaseApp) {
  if (location.hostname !== '127.0.0.1' || app.options.projectId !== 'demo-recall-saas') throw new Error('Ambiente de teste inválido.')
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(getFirestore(app), '127.0.0.1', 8182)
}
