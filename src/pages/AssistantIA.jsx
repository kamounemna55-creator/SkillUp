import { useEffect, useRef, useState } from 'react'
import { BookOpen, Code2, GitCompare, Plus, Send, Sparkles } from 'lucide-react'
import AssistantAvailability from '../components/assistant/AssistantAvailability'
import AssistantTurn from '../components/assistant/AssistantTurn'
import { Button, ErrorState, Loading, PageHeading } from '../components/Ui'
import { checkAssistant, getAssistantStatus, sendQuestion } from '../services/aiService'
import '../styles/assistant.css'

const storageKey = 'skillup.assistant.conversation'
const questionLimit = 1600
const suggestions = [
  { icon: BookOpen, label: 'Comprendre un concept', question: 'Explique-moi les composants React avec un exemple pour débuter.' },
  { icon: Code2, label: 'Déboguer du code', question: 'Pourquoi mon code JavaScript affiche-t-il « undefined » ? Donne des exemples.' },
  { icon: GitCompare, label: 'Comparer des technologies', question: 'Quand utiliser une base de données SQL ou NoSQL ?' },
]

function readConversation() {
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey))
    if (Array.isArray(data)) return data.filter((turn) => typeof turn?.id === 'string' &&
      typeof turn.question === 'string' && typeof turn.answer === 'string')
  } catch {
    // La conversation reste disponible en mémoire lorsque le stockage est inaccessible.
  }
  return []
}

function contextFor(turns) {
  const recent = []
  let remaining = 20000
  for (const { question, answer } of turns.slice(-6).reverse()) {
    remaining -= question.length + answer.length
    if (remaining < 0) break
    recent.unshift({ question, answer })
  }
  return recent
}

export default function AssistantIA() {
  const [turns, setTurns] = useState(readConversation)
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState(null)
  const [availability, setAvailability] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const active = useRef(null)
  const textarea = useRef(null)
  const thread = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    getAssistantStatus(controller.signal).then(
      (status) => { if (!controller.signal.aborted) setAvailability((previous) => previous ?? status) },
      (issue) => { if (!controller.signal.aborted) setAvailability((previous) => previous ?? { state: 'offline', error: issue.code }) },
    )
    return () => {
      controller.abort()
      active.current?.abort()
      active.current = null
    }
  }, [])

  useEffect(() => {
    try {
      if (turns.length) sessionStorage.setItem(storageKey, JSON.stringify(turns))
      else sessionStorage.removeItem(storageKey)
    } catch {
      // Le stockage de session est facultatif pour le fonctionnement de l’assistant.
    }
  }, [turns])

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [turns, pending])

  async function run(operation, prompt) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setError(null)

    try {
      if (operation === 'question') {
        setPending(prompt)
        const result = await sendQuestion(prompt, contextFor(turns), controller.signal)
        if (controller.signal.aborted) return
        const turn = { id: result.id, question: prompt, answer: result.answer }
        setTurns((previous) => [...previous, turn])
        setQuestion('')
        setAvailability(result.availability)
      } else {
        const status = await (operation === 'refresh' ? getAssistantStatus : checkAssistant)(controller.signal)
        if (!controller.signal.aborted) setAvailability(status)
      }
    } catch (issue) {
      if (controller.signal.aborted) return
      if (issue.availability) setAvailability(issue.availability)
      else if (issue.code === 'BACKEND_OFFLINE') setAvailability({ state: 'offline', error: issue.code })
      setError({ message: issue.message, operation, prompt })
    } finally {
      if (active.current === controller) {
        active.current = null
        setPending(null)
        setBusy(false)
      }
    }
  }

  function startConversation() {
    active.current?.abort()
    active.current = null
    setTurns([])
    setQuestion('')
    setPending(null)
    setError(null)
    setBusy(false)
    textarea.current?.focus()
  }

  function setDraft(value) {
    setQuestion(value)
    setError(null)
  }

  return (
    <>
      <PageHeading title="Assistant IA" description="Comprenez vos cours, explorez l’informatique et avancez dans vos révisions."
        action={<Button variant="secondary" onClick={startConversation}><Plus size={18} /> Nouvelle conversation</Button>} />
      <AssistantAvailability availability={availability} disabled={busy}
        onCheck={(refresh) => run(refresh ? 'refresh' : 'check')} />

      <section className="assistant-chat surface" aria-labelledby="conversation-heading">
        <header className="assistant-chat-header">
          <span className="icon-tile"><Sparkles size={20} /></span>
          <h2 id="conversation-heading">Conversation</h2>
        </header>

        <div ref={thread} className="assistant-thread" role="log" aria-labelledby="conversation-heading" tabIndex={0}>
          {turns.length === 0 && !pending && <div className="assistant-welcome">
            <h3>Bienvenue ! Sur quoi travaillez-vous ?</h3>
            <p>Posez une question ou choisissez un sujet pour commencer.</p>
            <div className="assistant-suggestions">
              {suggestions.map(({ icon: Icon, label, question: example }) => (
                <Button key={label} variant="secondary" disabled={busy}
                  onClick={() => { setDraft(example); textarea.current?.focus() }}><Icon size={17} />{label}</Button>
              ))}
            </div>
          </div>}
          {turns.map((turn) => <AssistantTurn key={turn.id} question={turn.question} answer={turn.answer} />)}
          {pending && <><AssistantTurn question={pending} /><Loading label="Préparation de la réponse…" /></>}
          {busy && !pending && <Loading label="Vérification du service…" />}
        </div>

        <form className="assistant-composer" onSubmit={(event) => {
          event.preventDefault()
          if (question.trim()) run('question', question.trim())
        }}>
          {error && <ErrorState message={error.message} onRetry={() => run(error.operation, error.prompt)} />}
          <label className="field"><span>Votre question</span>
            <textarea ref={textarea} rows={3} value={question} maxLength={questionLimit}
              placeholder="Par exemple, comment fonctionne une jointure SQL ?" readOnly={busy}
              onChange={(event) => setDraft(event.target.value)} aria-describedby="assistant-privacy" />
          </label>
          <div className="assistant-composer-footer">
            <p id="assistant-privacy">Gardez les mots de passe et les données personnelles hors de vos questions.</p>
            <Button type="submit" disabled={!question.trim() || busy}><Send size={17} /> Poser la question</Button>
          </div>
        </form>
      </section>
    </>
  )
}
