import { useEffect, useState } from 'react'

export function useRequest(request, key) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = JSON.stringify([key, attempt])

  useEffect(() => {
    const controller = new AbortController()

    Promise.resolve().then(() => request(controller.signal)).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ requestKey, data })
      },
      (error) => {
        if (controller.signal.aborted) return
        const message = error instanceof TypeError || error.name === 'TimeoutError'
          ? 'Impossible de joindre Open Library. Vérifiez votre connexion puis réessayez.'
          : error.message
        setResult({ requestKey, error: message })
      },
    )

    return () => controller.abort()
  }, [request, requestKey])

  const current = result?.requestKey === requestKey ? result : null
  return { ...current, loading: !current, retry: () => setAttempt((value) => value + 1) }
}
