import { Mail, UserRound } from 'lucide-react'

export function ProviderIcon({ provider }: { provider: 'google' | 'apple' | 'email' | 'anonymous' }) {
  if (provider === 'google') return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"/>
    <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.95-3.38.95-2.61 0-4.83-1.76-5.62-4.13H3.03v2.6A10 10 0 0 0 12 22Z"/>
    <path fill="#FBBC05" d="M6.38 13.9a6 6 0 0 1 0-3.8V7.5H3.03a10 10 0 0 0 0 9l3.35-2.6Z"/>
    <path fill="#EA4335" d="M12 5.97c1.47 0 2.78.51 3.82 1.51l2.87-2.87A9.63 9.63 0 0 0 12 2a10 10 0 0 0-8.97 5.5l3.35 2.6A5.95 5.95 0 0 1 12 5.97Z"/>
  </svg>
  if (provider === 'apple') return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.1 12.3c0-2 1.7-3 1.8-3.1-.9-1.4-2.4-1.6-3-1.7-1.3-.1-2.5.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.5 0-2.8.9-3.6 2.2-1.5 2.6-.4 6.4 1.1 8.5.7 1 1.5 2.1 2.6 2.1 1.2 0 1.6-.7 3-.7 1.3 0 1.7.7 2.9.7 1.2 0 1.9-1.1 2.6-2.1.8-1.1 1.1-2.1 1.1-2.2-.1 0-2.5-1-2.5-3.8ZM15 6.1c.6-.7 1.1-1.7 1-2.7-.8 0-1.8.5-2.5 1.3-.6.6-1.1 1.6-1 2.6.9.1 1.8-.4 2.5-1.2Z"/>
  </svg>
  return provider === 'anonymous' ? <UserRound size={18} aria-hidden="true"/> : <Mail size={18} aria-hidden="true"/>
}
