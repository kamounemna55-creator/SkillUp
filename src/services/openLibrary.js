const origin = 'https://openlibrary.org'
const coverOrigin = 'https://covers.openlibrary.org/b/id'
const bookFields = 'key,title,subtitle,author_name,subject,first_publish_year,cover_i,edition_count,publisher,isbn'
const pageSize = 9
const responseCache = new Map()
let nextRequestAt = 0

export const topics = [
  { id: 'all', label: 'Tous les thèmes' },
  { id: 'programming', label: 'Programmation', subject: 'Computer programming' },
  { id: 'web', label: 'Développement web', subject: 'Web site development' },
  { id: 'data', label: 'Bases de données', subject: 'Databases' },
  { id: 'networks', label: 'Réseaux', subject: 'Computer networks' },
  { id: 'ai', label: 'Intelligence artificielle', subject: 'Artificial intelligence' },
  { id: 'math', label: 'Mathématiques', subject: 'Mathematics' },
]

export const validWorkId = (value) => typeof value === 'string' && /^OL\d+W$/.test(value)

function waitForRequestSlot(signal) {
  signal.throwIfAborted()
  const delay = Math.max(0, nextRequestAt - Date.now())
  if (!delay) {
    nextRequestAt = Date.now() + 1050
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    function onAbort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, delay)
    signal.addEventListener('abort', onAbort, { once: true })
  }).then(() => waitForRequestSlot(signal))
}

async function getJson(path, signal) {
  signal.throwIfAborted()
  const cached = responseCache.get(path)
  if (cached && cached.expires > Date.now()) return cached.data

  await waitForRequestSlot(signal)
  signal.throwIfAborted()
  const response = await fetch(`${origin}${path}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (!response.ok) {
    if (response.status === 404) throw new Error('Cette ressource est introuvable sur Open Library.')
    if (response.status === 429) throw new Error('Open Library reçoit trop de demandes. Réessayez dans un instant.')
    throw new Error('Open Library est temporairement indisponible. Réessayez dans un instant.')
  }

  const data = await response.json()
  responseCache.delete(path)
  responseCache.set(path, { data, expires: Date.now() + 5 * 60 * 1000 })
  if (responseCache.size > 60) responseCache.delete(responseCache.keys().next().value)
  return data
}

const stringValue = (value) => typeof value === 'string' ? value.trim() : ''
const strings = (value) => Array.isArray(value) ? [...new Set(value.map(stringValue).filter(Boolean))] : []
const positiveInt = (value) => Number.isInteger(value) && value > 0 ? value : null

function normalizeBook(doc, topic) {
  const id = stringValue(doc?.key).split('/').at(-1)
  if (!validWorkId(id)) return null

  const subjects = strings(doc.subject)
  const matchingTopic = topics.find((entry) => entry.subject &&
    subjects.some((subject) => subject.toLowerCase() === entry.subject.toLowerCase()))
  return {
    id,
    title: stringValue(doc.title) || 'Titre indisponible',
    subtitle: stringValue(doc.subtitle),
    authors: strings(doc.author_name),
    subjects,
    category: topic?.subject ? topic.label : matchingTopic?.label || subjects[0] || 'Catégorie non renseignée',
    year: positiveInt(doc.first_publish_year),
    coverId: positiveInt(doc.cover_i),
  }
}

function searchPath(q, { page = 1, limit = pageSize, fields = bookFields } = {}) {
  const params = new URLSearchParams({ q, page: String(page), limit: String(limit), fields, lang: 'fr' })
  return `/search.json?${params}`
}

function subjectQuery(topic) {
  return `subject:"${topic.subject}"`
}

export async function searchBooks({ keyword, topicId, page }, signal) {
  const topic = topics.find((entry) => entry.id === topicId)
  const subject = topic?.subject ? subjectQuery(topic) : `(${topics.slice(1).map(subjectQuery).join(' OR ')})`
  const words = keyword.match(/[\p{L}\p{N}]+/gu) ?? []
  const terms = words.map((word) => `"${word}"`).join(' AND ')
  const query = terms ? `(${terms}) AND ${subject}` : subject
  const fields = 'key,title,subtitle,author_name,subject,first_publish_year,cover_i'
  const data = await getJson(searchPath(query, { page, fields }), signal)
  if (!Array.isArray(data.docs)) throw new Error('Open Library a renvoyé des résultats illisibles.')

  const books = data.docs.map((doc) => normalizeBook(doc, topic)).filter(Boolean)
  const distinct = [...new Map(books.map((book) => [book.id, book])).values()]
  const total = data.numFound ?? data.num_found ?? distinct.length
  return { books: distinct, total, pageCount: Math.ceil(total / pageSize), exact: data.numFoundExact !== false }
}

export async function getBook(id, signal, savedBook) {
  if (!validWorkId(id)) throw new Error('L’identifiant de cette ressource est invalide.')
  const work = await getJson(`/works/${id}.json`, signal)
  const metadata = await getJson(searchPath(`key:/works/${id}`, { limit: 1 }), signal).catch(() => {
    signal.throwIfAborted()
    return null
  })

  const doc = metadata?.docs?.[0]
  const book = (doc && normalizeBook(doc)) || savedBook
  const subjects = strings(work.subjects)
  const coverId = Array.isArray(work.covers) ? work.covers.find(positiveInt) : null
  const workAuthors = Array.isArray(work.authors)
    ? strings(work.authors.map((entry) => entry?.author?.name || entry?.name)) : []

  return {
    id,
    title: stringValue(work.title) || book?.title || 'Titre indisponible',
    subtitle: stringValue(work.subtitle) || book?.subtitle || '',
    authors: book?.authors?.length ? book.authors : workAuthors,
    subjects: subjects.length ? subjects : book?.subjects ?? [],
    category: book?.category || subjects[0] || 'Catégorie non renseignée',
    year: book?.year || positiveInt(work.first_publish_year),
    firstPublished: stringValue(work.first_publish_date),
    coverId: coverId || book?.coverId || null,
    description: stringValue(work.description?.value ?? work.description),
    publishers: strings(doc?.publisher).slice(0, 5),
    isbn: strings(doc?.isbn)[0],
    editionCount: positiveInt(doc?.edition_count),
  }
}

export function coverUrl(coverId, size) {
  return `${coverOrigin}/${coverId}-${size}.jpg`
}

export function originalBookUrl(id) {
  return `${origin}/works/${id}`
}
