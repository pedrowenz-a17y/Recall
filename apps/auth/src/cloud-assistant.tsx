import type { FirebaseApp } from 'firebase/app'
import { Sparkles } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { cloudAIConfigured, cloudAIError, generateFromTranscript, questionLimit } from './cloud-ai'

export function CloudAssistant({ app, transcript }: { app: FirebaseApp; transcript: string }) {
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<{ source: string; heading: string; text: string }>()
  const [error, setError] = useState('')
  const available = cloudAIConfigured && Boolean(transcript.trim())

  async function run(query?: string) {
    if (!available || pending) return
    setPending(true)
    setResult(undefined)
    setError('')
    try {
      const text = await generateFromTranscript(app, transcript, query)
      setResult({ source: transcript, heading: query ? 'Resposta' : 'Resumo', text })
    } catch (reason) { setError(cloudAIError(reason)) }
    finally { setPending(false) }
  }

  function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (question.trim()) void run(question)
  }

  return <section className="cloud-assistant" aria-busy={pending} aria-labelledby="cloud-assistant-title">
    <div className="cloud-assistant-title">
      <Sparkles size={20} aria-hidden="true" />
      <h2 id="cloud-assistant-title">IA na nuvem</h2>
    </div>
    {cloudAIConfigured ? <>
      <p>Ao pedir um resumo ou fazer uma pergunta, você envia o texto desta conversa ao Gemini.</p>
      <form onSubmit={ask}>
        <label>Pergunta sobre a transcrição
          <textarea rows={2} maxLength={questionLimit} value={question} disabled={!available || pending}
            onChange={event => setQuestion(event.target.value)} />
        </label>
        <div className="workspace-actions">
          <button type="submit" disabled={!available || pending || !question.trim()}>Perguntar à IA</button>
          <button className="secondary" type="button" disabled={!available || pending} onClick={() => void run()}>
            Gerar resumo
          </button>
        </div>
      </form>
      {pending && <p role="status">Consultando a IA na nuvem…</p>}
      {error && <p role="alert">{error}</p>}
      {result && result.source === transcript && <div className="cloud-answer" role="status">
        <h3>{result.heading}</h3>
        <p>{result.text}</p>
      </div>}
    </> : <p role="status">A IA na nuvem aguarda ativação no projeto do Recall.</p>}
  </section>
}
