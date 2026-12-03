import { randomUUID } from 'node:crypto'
import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import express from 'express'
import { AssistantError, readProviderConfig, requestAnswer, validateConversation } from './services/assistant.js'

const apiPath = '/api/assistant'
const statusLifetime = 5 * 60 * 1000
const loopback = new Set(['localhost', '127.0.0.1', '[::1]'])

export function createAssistantApp({ env = process.env, providerRequest = fetch, providerTimeout } = {}) {
  const app = express()
  const config = readProviderConfig(env)
  const allowedOrigins = new Set((env.ASSISTANT_ALLOWED_ORIGINS ?? '').split(',').map((item) => item.trim()).filter(Boolean))
  let lastCheck = null
  let probeInProgress = false

  app.disable('x-powered-by')
  app.use(apiPath, cors((req, callback) => {
    const origin = req.get('Origin')
    if (!origin) return callback(null, { origin: false })
    const parsed = URL.canParse(origin) ? new URL(origin) : null
    const fromLocalProxy = parsed?.protocol === 'http:' && loopback.has(parsed.hostname) && parsed.host === req.get('Host')
    if (!allowedOrigins.has(origin) && !fromLocalProxy) return callback(new AssistantError('ORIGIN_DENIED', 403))
    callback(null, { origin, methods: ['GET', 'POST', 'OPTIONS'], allowedHeaders: ['Content-Type'] })
  }))
  app.use(apiPath, (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  }, express.json({ limit: '160kb' }))

  function availability() {
    const current = lastCheck && Date.now() - Date.parse(lastCheck.checkedAt) < statusLifetime ? lastCheck : null
    return {
      backend: 'available',
      state: config.error ? 'unconfigured' : current?.state ?? 'unverified',
      error: config.error ?? current?.error ?? null,
      checkedAt: current?.checkedAt ?? null,
      ...(config.missing ? { missing: config.missing } : {}),
    }
  }

  async function generate(res, conversation) {
    if (config.error) throw new AssistantError(config.error, 503)
    const controller = new AbortController()
    const onClose = () => { if (!res.writableEnded) controller.abort() }
    res.once('close', onClose)

    try {
      const answer = await requestAnswer(config, conversation, {
        signal: controller.signal, request: providerRequest, timeout: providerTimeout,
      })
      if (!controller.signal.aborted) lastCheck = { state: 'ready', error: null, checkedAt: new Date().toISOString() }
      return answer
    } catch (error) {
      if (!controller.signal.aborted && error.code !== 'CONTENT_FILTERED') {
        lastCheck = { state: 'unavailable', error: error.code, checkedAt: new Date().toISOString() }
      }
      throw error
    } finally {
      res.off('close', onClose)
    }
  }

  app.get(`${apiPath}/status`, (_req, res) => res.json(availability()))

  app.post(`${apiPath}/check`, async (_req, res) => {
    if (probeInProgress) throw new AssistantError('CHECK_IN_PROGRESS', 429)
    probeInProgress = true
    try {
      await generate(res, { question: 'Explique en une phrase à quoi sert une variable en programmation.', history: [] })
      if (!res.destroyed) res.json(availability())
    } finally {
      probeInProgress = false
    }
  })

  app.post(`${apiPath}/chat`, async (req, res) => {
    if (!req.is('application/json')) throw new AssistantError('INVALID_REQUEST', 415)
    const conversation = validateConversation(req.body)
    const answer = await generate(res, conversation)
    if (!res.destroyed) res.json({ id: randomUUID(), answer, availability: availability() })
  })

  app.use(apiPath, (_req, res) => res.status(404).json({ code: 'ROUTE_NOT_FOUND' }))

  app.use((error, _req, res, _next) => {
    if (res.destroyed) return
    if (error instanceof AssistantError) return res.status(error.status).json({ code: error.code, availability: availability() })
    if (error.type === 'entity.too.large') return res.status(413).json({ code: 'REQUEST_TOO_LARGE' })
    if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ code: 'INVALID_REQUEST' })
    return res.status(500).json({ code: 'SERVER_ERROR' })
  })

  return app
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    loadEnvFile(new URL('./.env', import.meta.url))
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Impossible de lire la configuration privée de l’assistant.')
      process.exit(1)
    }
  }

  createAssistantApp().listen(3001, '127.0.0.1', (error) => {
    if (error) {
      console.error('Impossible de démarrer l’API SkillUp sur le port 3001.')
      process.exitCode = 1
      return
    }
    console.log('API SkillUp disponible sur http://127.0.0.1:3001/api/assistant/status')
  })
}
