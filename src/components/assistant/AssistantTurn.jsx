import { useState } from 'react'
import { Copy, Sparkles } from 'lucide-react'
import Markdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import { Button } from '../Ui'

const markdownComponents = {
  a: ({ children }) => <span>{children}</span>,
  h1: ({ children }) => <h4>{children}</h4>,
  h2: ({ children }) => <h4>{children}</h4>,
  h3: ({ children }) => <h4>{children}</h4>,
  h4: ({ children }) => <h4>{children}</h4>,
  h5: ({ children }) => <h5>{children}</h5>,
  h6: ({ children }) => <h6>{children}</h6>,
}

export default function AssistantTurn({ question, answer }) {
  const [copyStatus, setCopyStatus] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(answer)
      setCopyStatus('Réponse copiée.')
    } catch {
      setCopyStatus('Copie indisponible. Vous pouvez sélectionner le texte de la réponse.')
    }
  }

  return (
    <div className="assistant-turn">
      <article className="assistant-bubble assistant-bubble--question">
        <h3>Vous</h3><p>{question}</p>
      </article>
      {answer && <article className="assistant-bubble assistant-bubble--answer">
        <h3><Sparkles size={16} /> SkillUp</h3>
        <div className="assistant-markdown"><Markdown skipHtml disallowedElements={['img']}
          remarkPlugins={[remarkBreaks]} components={markdownComponents}>{answer}</Markdown></div>
        <div className="assistant-copy">
          <Button variant="text" onClick={copy}><Copy size={15} /> Copier la réponse</Button>
          <span role="status">{copyStatus}</span>
        </div>
      </article>}
    </div>
  )
}
