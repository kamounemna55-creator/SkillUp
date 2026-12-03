import { useCallback, useState } from 'react'
import { BookOpen, ChevronDown, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { BookCard } from '../components/BookCard'
import { Button, EmptyState, ErrorState, Loading, PageHeading } from '../components/Ui'
import { useRequest } from '../hooks/useRequest'
import { searchBooks, topics } from '../services/openLibrary'

const formatCount = new Intl.NumberFormat('fr-FR')

function CatalogSearch({ keyword, topicId, onSearch, onTopic }) {
  const [input, setInput] = useState(keyword)

  function submit(event) {
    event.preventDefault()
    const value = input.trim()
    setInput(value)
    onSearch(value)
  }

  return (
    <div className="catalog-tools surface">
      <form className="catalog-search" role="search" onSubmit={submit}>
        <label className="field search-field">
          <span>Rechercher un livre</span>
          <div className="search-input"><Search size={18} /><input type="search" value={input}
            onChange={(event) => setInput(event.target.value)} placeholder="Un titre, un auteur ou un mot-clé" maxLength={100} /></div>
        </label>
        <Button type="submit">Rechercher</Button>
      </form>
      <label className="field catalog-filter">
        <span>Thème</span>
        <span className="select-wrap">
          <select value={topicId} onChange={(event) => onTopic(event.target.value)}>
            {topics.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select><ChevronDown size={17} />
        </span>
      </label>
    </div>
  )
}

export default function Catalog({ favoriteIds, onToggleFavorite }) {
  const [params, setParams] = useSearchParams()
  const keyword = (params.get('q') ?? '').trim().slice(0, 100)
  const topicId = topics.find(({ id }) => id === params.get('theme'))?.id ?? 'all'
  const pageParam = Number(params.get('page'))
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1
  const request = useCallback((signal) => searchBooks({ keyword, topicId, page }, signal), [keyword, topicId, page])
  const { data, loading, error, retry } = useRequest(request, [keyword, topicId, page])
  const currentSearch = params.toString()

  function changeSearch(nextKeyword, nextTopic, nextPage = 1) {
    const next = new URLSearchParams()
    if (nextKeyword) next.set('q', nextKeyword)
    if (nextTopic !== 'all') next.set('theme', nextTopic)
    if (nextPage > 1) next.set('page', String(nextPage))
    if (next.toString() !== currentSearch) setParams(next)
  }

  function changePage(nextPage) {
    changeSearch(keyword, topicId, nextPage)
    document.getElementById('catalog-results').focus({ preventScroll: true })
    document.getElementById('catalog-results').scrollIntoView({ block: 'start' })
  }

  return (
    <>
      <PageHeading title="Ressources" description="Explorez le catalogue Open Library pour approfondir les sujets qui vous intéressent." />
      <CatalogSearch key={keyword} keyword={keyword} topicId={topicId}
        onSearch={(value) => changeSearch(value, topicId)} onTopic={(value) => changeSearch(keyword, value)} />

      <section id="catalog-results" className="catalog-results" aria-label="Résultats de recherche" tabIndex={-1}>
        {loading && <div className="surface"><Loading label="Recherche dans Open Library…" /></div>}
        {error && <ErrorState message={error} onRetry={retry} />}
        {data && (data.books.length ? (
          <>
            <p className="result-count" role="status">{!data.exact && 'Environ '}{formatCount.format(data.total)} {data.total === 1 ? 'ressource trouvée' : 'ressources trouvées'}</p>
            <div className="book-grid">
              {data.books.map((book) => (
                <BookCard key={book.id} book={book} favorite={favoriteIds.has(book.id)} onToggle={onToggleFavorite}
                  detailsState={{ catalogSearch: currentSearch, book }} />
              ))}
            </div>
          </>
        ) : (
          <div className="surface">
            <EmptyState icon={BookOpen} title="Aucune ressource trouvée" description="Essayez un autre mot-clé ou choisissez un autre thème.">
              {(keyword || topicId !== 'all' || page !== 1) && <Button variant="secondary" onClick={() => changeSearch('', 'all')}>Réinitialiser la recherche</Button>}
            </EmptyState>
          </div>
        ))}
        {data && (data.pageCount > 1 || page > 1) && (
          <nav className="pagination" aria-label="Pagination des résultats">
            <Button variant="secondary" disabled={page === 1} onClick={() => changePage(page - 1)}>Précédente</Button>
            <span>Page {formatCount.format(page)}{data.pageCount >= page && ` sur ${formatCount.format(data.pageCount)}`}</span>
            <Button variant="secondary" disabled={page >= data.pageCount} onClick={() => changePage(page + 1)}>Suivante</Button>
          </nav>
        )}
      </section>
    </>
  )
}
