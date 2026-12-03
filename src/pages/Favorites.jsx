import { BookOpen, Heart } from 'lucide-react'
import { BookCard } from '../components/BookCard'
import { Button, EmptyState, PageHeading } from '../components/Ui'

export default function Favorites({ favorites, onToggleFavorite }) {
  const count = favorites.length
  return (
    <>
      <PageHeading title="Favoris" description="Tous les livres que vous avez sauvegardés, réunis au même endroit."
        action={<Button to="/ressources" variant="secondary"><BookOpen size={18} /> Explorer le catalogue</Button>} />
      <p className="result-count" role="status">{count} {count === 1 ? 'ressource sauvegardée' : 'ressources sauvegardées'}</p>
      {count ? (
        <div className="book-grid">
          {favorites.map((book) => (
            <BookCard key={book.id} book={book} favorite onToggle={onToggleFavorite} detailsState={{ book }} />
          ))}
        </div>
      ) : (
        <div className="surface"><EmptyState icon={Heart} title="Aucun favori pour le moment"
          description="Utilisez le cœur sur une ressource pour la retrouver ici." /></div>
      )}
    </>
  )
}
