import { useCallback } from 'react'
import { ExternalLink } from 'lucide-react'
import { useLocation, useParams } from 'react-router-dom'
import { BookCover, FavoriteButton } from '../components/BookCard'
import { Button, ErrorState, Loading } from '../components/Ui'
import { useRequest } from '../hooks/useRequest'
import { getBook, originalBookUrl } from '../services/openLibrary'

export default function BookDetails({ favorites, favoriteIds, onToggleFavorite }) {
  const { id } = useParams()
  const { state } = useLocation()
  const fallback = state?.book?.id === id ? state.book : favorites.find((book) => book.id === id)
  const request = useCallback((signal) => getBook(id, signal, fallback), [id, fallback])
  const { data: book, loading, error, retry } = useRequest(request, id)
  const backTo = state?.catalogSearch ? `/ressources?${state.catalogSearch}` : '/ressources'

  return (
    <>
      <Button to={backTo} variant="secondary" className="details-back">Retour au catalogue</Button>
      {loading && <div className="surface"><Loading label="Chargement de la ressource…" /></div>}
      {error && <ErrorState message={error} onRetry={retry} />}
      {book && (
        <>
          <article className="surface details-hero">
            <div className="details-art"><BookCover book={book} large /></div>
            <div className="details-intro">
              <span className="pill pill--indigo">{book.category}</span>
              <h1>{book.title}{book.subtitle && <span className="book-subtitle">{book.subtitle}</span>}</h1>
              <p>{book.authors.length ? book.authors.join(', ') : 'Auteur non renseigné'}</p>
              <div className="details-actions">
                <a className="button button--primary" href={originalBookUrl(id)} target="_blank" rel="noreferrer">Voir sur Open Library <ExternalLink size={17} /></a>
                <FavoriteButton book={book} favorite={favoriteIds.has(id)} onToggle={onToggleFavorite} />
              </div>
            </div>
          </article>
          <div className="details-grid">
            <section className="surface details-panel">
              <h2>Description</h2>
              <p className="book-description">{book.description || 'Open Library ne fournit pas de description pour ce livre.'}</p>
              {book.subjects.length > 0 && (
                <><h3>Catégories</h3><ul className="subject-list">
                  {book.subjects.slice(0, 12).map((subject) => <li className="pill pill--indigo" key={subject}>{subject}</li>)}
                </ul></>
              )}
            </section>
            <section className="surface details-panel">
              <h2>Informations bibliographiques</h2>
              <dl className="bibliography">
                <div><dt>Première publication</dt><dd>{book.year || book.firstPublished || 'Non renseignée'}</dd></div>
                {book.publishers.length > 0 && <div><dt>Maisons d’édition</dt><dd>{book.publishers.join(', ')}</dd></div>}
                {book.isbn && <div><dt>ISBN</dt><dd>{book.isbn}</dd></div>}
                {book.editionCount && <div><dt>Éditions référencées</dt><dd>{book.editionCount}</dd></div>}
                <div><dt>Identifiant Open Library</dt><dd>{id}</dd></div>
              </dl>
            </section>
          </div>
        </>
      )}
    </>
  )
}
