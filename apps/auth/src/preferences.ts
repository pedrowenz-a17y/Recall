import { doc, type Firestore } from 'firebase/firestore'
export type Preferences = { theme: 'system' | 'light' | 'dark'; notices: boolean }
export const defaults: Preferences = { theme: 'system', notices: true }
export const preferenceRef = (db: Firestore, uid: string) => doc(db, 'accounts', uid, 'settings', 'preferences')
