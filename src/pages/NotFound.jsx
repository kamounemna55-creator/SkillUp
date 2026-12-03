import { Compass } from 'lucide-react'
import { Button, EmptyState } from '../components/Ui'

export default function NotFound() {
  return (
    <section className="surface not-found">
      <p className="not-found-code">404</p>
      <h1>Page introuvable</h1>
      <EmptyState icon={Compass} title="Vérifiez l’adresse de cette page"
        description="Vous pouvez retrouver tous les modules depuis le tableau de bord.">
        <Button to="/">Retour à l’accueil</Button>
      </EmptyState>
    </section>
  )
}
