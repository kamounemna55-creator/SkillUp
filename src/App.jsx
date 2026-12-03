import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { useLocalStorage } from './hooks/useLocalStorage'
import AssistantIA from './pages/AssistantIA'
import BookDetails from './pages/BookDetails'
import Catalog from './pages/Catalog'
import Dashboard from './pages/Dashboard'
import Favorites from './pages/Favorites'
import NotFound from './pages/NotFound'
import Revisions from './pages/Revisions'
import { createTaskId } from './utils/revisions'

export default function App() {
  const [favorites, setFavorites, favoritesError] = useLocalStorage('skillup.favorites')
  const [tasks, setTasks, tasksError] = useLocalStorage('skillup.tasks')
  const [notice, setNotice] = useState(null)
  const favoriteIds = new Set(favorites.map((book) => book.id))

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(null), 4200)
    return () => clearTimeout(timer)
  }, [notice])

  function notify(message) {
    setNotice({ message })
  }

  function toggleFavorite(book) {
    const remove = favoriteIds.has(book.id)
    const { id, title, authors, category, year, coverId, subtitle, subjects } = book
    const savedBook = { id, title, authors, category, year, coverId, subtitle, subjects: subjects.slice(0, 12) }
    setFavorites((list) => {
      if (remove) return list.filter((item) => item.id !== id)
      if (list.some((item) => item.id === id)) return list
      return [...list, savedBook]
    })
    notify(remove ? 'Ressource retirée des favoris.' : 'Ressource ajoutée aux favoris.')
  }

  function saveTask(values, id) {
    if (id) {
      setTasks((list) => list.map((task) => task.id === id ? { ...task, ...values } : task))
      notify('Tâche modifiée.')
      return
    }

    const task = { ...values, id: createTaskId(), status: 'pending' }
    setTasks((list) => [...list, task])
    notify('Tâche créée.')
  }

  function toggleTask(task) {
    const status = task.status === 'done' ? 'pending' : 'done'
    setTasks((list) => list.map((item) => item.id === task.id ? { ...item, status } : item))
    notify(status === 'done' ? 'Tâche terminée.' : 'Tâche repassée en cours.')
  }

  function deleteTask(id) {
    setTasks((list) => list.filter((task) => task.id !== id))
    notify('Tâche supprimée.')
  }

  return (
    <Routes>
      <Route element={<Layout notice={notice} onDismissNotice={() => setNotice(null)} storageError={favoritesError || tasksError} />}>
        <Route index element={<Dashboard tasks={tasks} favoriteCount={favorites.length} />} />
        <Route path="ressources" element={<Catalog favoriteIds={favoriteIds} onToggleFavorite={toggleFavorite} />} />
        <Route path="ressources/:id" element={<BookDetails favorites={favorites} favoriteIds={favoriteIds} onToggleFavorite={toggleFavorite} />} />
        <Route path="favoris" element={<Favorites favorites={favorites} onToggleFavorite={toggleFavorite} />} />
        <Route path="revisions" element={<Revisions tasks={tasks} onSave={saveTask} onDelete={deleteTask} onToggle={toggleTask} />} />
        <Route path="assistant" element={<AssistantIA />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
