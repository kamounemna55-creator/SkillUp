import { useState } from 'react'
import { BookOpen, Heart } from 'lucide-react'
import { coverUrl } from '../services/openLibrary'
import { Button } from './Ui'

export function BookCover({ book, large = false }) {
  const [image, setImage] = useState(null)
  const src = book.coverId ? coverUrl(book.coverId, large ? 'L' : 'M') : ''
  const currentImage = image?.src === src ? image : null
  const showCover = Boolean(src) && !currentImage?.failed
  const loaded = showCover && Boolean(currentImage)

  function checkImage(event) {
    const { naturalWidth, naturalHeight } = event.currentTarget
    setImage({ src, failed: naturalWidth <= 1 || naturalHeight <= 1 })
  }

  return (
    <div className={`book-cover ${large ? 'book-cover--large' : ''}`}>
      {showCover && <img key={src} src={src} className={loaded ? undefined : 'cover-loading'}
        alt={`Couverture de ${book.title}`} loading={large ? 'eager' : 'lazy'} onLoad={checkImage}
        onError={() => setImage({ src, failed: true })} />}
      {!loaded && (
        <div className="cover-placeholder" role={showCover ? undefined : 'img'}
          aria-hidden={showCover ? true : undefined} aria-label={showCover ? undefined : 'Couverture indisponible'}>
          <BookOpen size={large ? 45 : 30} />
        </div>
      )}
    </div>
  )
}

export function FavoriteButton({ book, favorite, onToggle, compact = false }) {
  const action = favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'
  return (
    <Button variant={compact ? 'icon' : 'secondary'} className={`favorite-button${favorite ? ' favorite-button--saved' : ''}`}
      aria-label={`${action} : ${book.title}`} aria-pressed={favorite} title={action} onClick={() => onToggle(book)}>
      <Heart size={19} fill={favorite ? 'currentColor' : 'none'} />
      {!compact && action}
    </Button>
  )
}

export function BookCard({ book, favorite, onToggle, detailsState }) {
  return (
    <article className="book-card surface">
      <div className="book-card-art">
        <BookCover book={book} />
        <FavoriteButton book={book} favorite={favorite} onToggle={onToggle} compact />
      </div>
      <div className="book-card-body">
        <span className="pill pill--indigo" title={book.category}>{book.category}</span>
        <h2>{book.title}</h2>
        <p>{book.authors.length ? book.authors.join(', ') : 'Auteur non renseigné'}</p>
        <div className="book-card-footer">
          <span>{book.year ?? 'Année inconnue'}</span>
          <Button to={`/ressources/${book.id}`} state={detailsState} variant="text" aria-label={`Voir les détails : ${book.title}`}>Voir les détails</Button>
        </div>
      </div>
    </article>
  )
}
