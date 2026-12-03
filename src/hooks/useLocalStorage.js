import { useEffect, useState } from 'react'

function readList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key))
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export function useLocalStorage(key) {
  const [items, setItems] = useState(() => readList(key))
  const [storageError, setStorageError] = useState(false)

  useEffect(() => {
    try {
      const serialized = JSON.stringify(items)
      if (localStorage.getItem(key) !== serialized) localStorage.setItem(key, serialized)
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [key, items])

  useEffect(() => {
    function sync(event) {
      if (event.storageArea === localStorage && (event.key === key || event.key === null)) {
        setItems(readList(key))
      }
    }

    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])

  return [items, setItems, storageError]
}
