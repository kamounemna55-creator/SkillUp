import { CircleCheck, CircleHelp, LoaderCircle, ShieldAlert } from 'lucide-react'
import { assistantMessage } from '../../services/aiService'
import { Button } from '../Ui'

const states = {
  loading: { label: 'Vérification du backend', icon: LoaderCircle },
  offline: { label: 'Backend indisponible', icon: ShieldAlert },
  unconfigured: { label: 'Service à configurer', icon: ShieldAlert },
  unverified: { label: 'Service à vérifier', icon: CircleHelp, description: 'Le backend est accessible. Posez une question ou vérifiez le fournisseur.' },
  ready: { label: 'Service opérationnel', icon: CircleCheck, description: 'Le fournisseur a répondu à la dernière vérification ou question.' },
  unavailable: { label: 'Service indisponible', icon: ShieldAlert },
}

export default function AssistantAvailability({ availability, disabled, onCheck }) {
  const state = availability?.state ?? 'loading'
  const { label, icon: Icon, description } = states[state] ?? states.unavailable
  const refresh = state === 'offline' || state === 'unconfigured'

  return (
    <div className={`assistant-availability assistant-availability--${state}`}>
      <div role="status" className="assistant-availability-copy">
        <Icon size={20} className={state === 'loading' ? 'spinner' : undefined} />
        <div><strong>{label}</strong><p>{availability?.error ? assistantMessage(availability.error, availability.missing) : description}</p></div>
      </div>
      {state !== 'loading' && <Button variant="secondary" disabled={disabled} onClick={() => onCheck(refresh)}>
        {refresh ? 'Actualiser le statut' : 'Vérifier le service'}
      </Button>}
    </div>
  )
}
