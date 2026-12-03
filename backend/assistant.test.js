import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createAssistantApp } from './server.js'

const testCredential = 'TEST_ONLY_PLACEHOLDER'
const settings = {
  AI_PROVIDER: 'chat-completions',
  AI_API_URL: 'https://assistant.example.test/v1/chat/completions',
  AI_MODEL: 'test-model',
  AI_API_KEY: testCredential,
}
const zaiSettings = {
  ...settings,
  AI_PROVIDER: 'zai',
  AI_API_URL: 'https://api.z.ai/api/paas/v4/chat/completions',
  AI_MODEL: 'glm-4.7-flash',
}
const geminiSettings = {
  ...settings,
  AI_PROVIDER: 'gemini',
  AI_API_URL: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  AI_MODEL: 'gemini-3.8-flash',
}
const unavailable = () => { assert.fail('Le test ne doit appeler aucun fournisseur.') }
const api = '/api/assistant'
const chatBody = (question, history) => ({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, history }),
})

async function withServer(options, run) {
  const server = createAssistantApp(options).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}${api}`
  try {
    await run((path, init) => fetch(`${base}${path}`, init))
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('le statut distingue le backend disponible de la configuration et bloque un fournisseur incompatible', async () => {
  await withServer({ env: { AI_PROVIDER: settings.AI_PROVIDER }, providerRequest: unavailable }, async (call) => {
    const status = await call('/status')
    assert.deepEqual(await status.json(), {
      backend: 'available', state: 'unconfigured', error: 'CONFIG_MISSING', checkedAt: null,
      missing: ['AI_API_URL', 'AI_MODEL', 'AI_API_KEY'],
    })
    const check = await call('/check', { method: 'POST' })
    assert.equal(check.status, 503)
    assert.equal((await check.json()).code, 'CONFIG_MISSING')
  })

  // Un modèle Gemini ou un hôte Google n’est accepté qu’avec le profil « gemini ».
  await withServer({ env: { ...settings, AI_MODEL: 'gemini-3.8-flash' }, providerRequest: unavailable }, async (call) => {
    assert.equal((await (await call('/status')).json()).error, 'CONFIG_INVALID')
  })

  await withServer({ env: { ...settings, AI_API_URL: 'https://aiplatform.googleapis.com./v1/chat/completions' }, providerRequest: unavailable }, async (call) => {
    assert.equal((await (await call('/status')).json()).error, 'CONFIG_INVALID')
  })
})

test('les questions, le corps des requêtes, l’historique et les origines sont validés', async () => {
  await withServer({ env: { ASSISTANT_ALLOWED_ORIGINS: 'https://skillup.example.test' }, providerRequest: unavailable }, async (call) => {
    for (const [body, code] of [
      [chatBody('  '), 'QUESTION_REQUIRED'],
      [chatBody('a'.repeat(1601)), 'QUESTION_TOO_LONG'],
      [chatBody('Question', [{ question: 'Ancienne question' }]), 'HISTORY_INVALID'],
      [{ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' }, 'INVALID_REQUEST'],
    ]) {
      const response = await call('/chat', body)
      assert.equal(response.status, 400)
      assert.equal((await response.json()).code, code)
    }

    const rejected = await call('/status', { headers: { Origin: 'https://other.example.test' } })
    assert.equal(rejected.status, 403)
    assert.equal(rejected.headers.get('Access-Control-Allow-Origin'), null)
    const accepted = await call('/status', { headers: { Origin: 'https://skillup.example.test' } })
    assert.equal(accepted.headers.get('Access-Control-Allow-Origin'), 'https://skillup.example.test')
  })
})

test('le transport transmet le contexte et le statut passe à opérationnel après une réponse valide', async () => {
  const calls = []
  const providerRequest = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) })
    return Response.json({ choices: [{ message: { content: `## Réponse\n${testCredential}` } }] })
  }

  await withServer({ env: settings, providerRequest }, async (call) => {
    const initial = await (await call('/status')).json()
    assert.equal(initial.state, 'unverified')
    assert.equal(calls.length, 0)

    const check = await call('/check', { method: 'POST' })
    assert.equal((await check.json()).state, 'ready')
    const response = await call('/chat', chatBody('Explique un composant.', [{ question: 'React ?', answer: 'Une bibliothèque.' }]))
    const result = await response.json()
    assert.ok(result.id)
    assert.equal(result.answer, '## Réponse\n[information protégée]')
    assert.equal(result.availability.state, 'ready')
    assert.equal(calls[1].url, settings.AI_API_URL)
    assert.equal(calls[1].init.headers.Authorization, `Bearer ${testCredential}`)
    assert.equal(calls[1].init.redirect, 'error')
    assert.equal(calls[1].body.model, settings.AI_MODEL)
    assert.deepEqual(calls[1].body.messages.slice(1), [
      { role: 'user', content: 'React ?' },
      { role: 'assistant', content: 'Une bibliothèque.' },
      { role: 'user', content: 'Explique un composant.' },
    ])
    assert.ok(!JSON.stringify(result).includes(testCredential))
  })
})

test('les erreurs du fournisseur sont traduites sans renvoyer ses détails ni la clé', async () => {
  const cases = [
    [401, 502, 'KEY_INVALID'], [403, 502, 'ACCESS_DENIED'], [404, 502, 'MODEL_UNAVAILABLE'],
    [429, 429, 'QUOTA_EXCEEDED'], [504, 504, 'PROVIDER_TIMEOUT'], [200, 502, 'EMPTY_ANSWER'],
  ]
  let upstreamStatus
  const providerRequest = async () => Response.json({ error: { message: testCredential } }, { status: upstreamStatus })
  await withServer({ env: settings, providerRequest }, async (call) => {
    for (const [upstream, expectedStatus, code] of cases) {
      upstreamStatus = upstream
      const response = await call('/chat', chatBody('Une question valide'))
      assert.equal(response.status, expectedStatus)
      const result = await response.json()
      assert.equal(result.code, code)
      assert.equal(result.availability.state, 'unavailable')
      assert.ok(!JSON.stringify(result).includes(testCredential))
    }
  })
})

test('Z.ai utilise la route standard et refuse les modèles ou modes qui ne correspondent pas au profil gratuit', async () => {
  for (const overrides of [
    { AI_MODEL: 'glm-4.7-flashx' },
    { AI_PROVIDER: 'chat-completions' },
    { AI_API_URL: settings.AI_API_URL },
  ]) {
    await withServer({ env: { ...zaiSettings, ...overrides }, providerRequest: unavailable }, async (call) => {
      const result = await (await call('/status')).json()
      assert.equal(result.error, 'CONFIG_INVALID')
    })
  }
})

test('Z.ai utilise max_tokens et traduit les erreurs du modèle, du quota et du filtrage', async () => {
  const cases = [
    [400, { code: 1211 }, 'MODEL_UNAVAILABLE'],
    [429, { error: { code: '1302' } }, 'QUOTA_EXCEEDED'],
    [402, {}, 'QUOTA_EXCEEDED'],
    [400, { error: { code: '1301' } }, 'CONTENT_FILTERED'],
    [200, { choices: [{ finish_reason: 'sensitive' }] }, 'CONTENT_FILTERED'],
  ]
  let current
  let upstreamRequest
  const providerRequest = async (url, init) => {
    upstreamRequest = { url, headers: init.headers, request: JSON.parse(init.body) }
    return Response.json(current[1], { status: current[0] })
  }

  await withServer({ env: zaiSettings, providerRequest }, async (call) => {
    assert.equal((await (await call('/status')).json()).state, 'unverified')
    for (const entry of cases) {
      current = entry
      const response = await call('/chat', chatBody('Une question valide'))
      assert.equal((await response.json()).code, entry[2])
      assert.equal(upstreamRequest.url, zaiSettings.AI_API_URL)
      assert.equal(upstreamRequest.headers.Authorization, `Bearer ${testCredential}`)
      assert.equal(upstreamRequest.request.model, zaiSettings.AI_MODEL)
      assert.equal(upstreamRequest.request.max_tokens, 1600)
      assert.equal(upstreamRequest.request.max_completion_tokens, undefined)
      assert.deepEqual(upstreamRequest.request.thinking, { type: 'disabled' })
    }
  })
})

test('Gemini utilise l’endpoint compatible OpenAI et refuse les configurations hors profil', async () => {
  for (const overrides of [
    { AI_MODEL: 'glm-4.7-flash' },
    { AI_PROVIDER: 'chat-completions' },
    { AI_API_URL: settings.AI_API_URL },
    { AI_API_URL: 'https://aiplatform.googleapis.com/v1/chat/completions' },
  ]) {
    await withServer({ env: { ...geminiSettings, ...overrides }, providerRequest: unavailable }, async (call) => {
      assert.equal((await (await call('/status')).json()).error, 'CONFIG_INVALID')
    })
  }
})

test('Gemini utilise max_tokens, un raisonnement réduit et traduit ses erreurs', async () => {
  const cases = [
    [400, [{ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'API key not valid. Please pass a valid API key.', details: [{ reason: 'API_KEY_INVALID' }] } }], 'KEY_INVALID'],
    [429, [{ error: { code: 429, status: 'RESOURCE_EXHAUSTED' } }], 'QUOTA_EXCEEDED'],
    [403, { error: { code: 403, status: 'PERMISSION_DENIED' } }, 'ACCESS_DENIED'],
    [404, { error: { code: 404, status: 'NOT_FOUND' } }, 'MODEL_UNAVAILABLE'],
  ]
  let current
  let upstreamRequest
  const providerRequest = async (url, init) => {
    upstreamRequest = { url, headers: init.headers, request: JSON.parse(init.body) }
    return Response.json(current[1], { status: current[0] })
  }

  await withServer({ env: geminiSettings, providerRequest }, async (call) => {
    assert.equal((await (await call('/status')).json()).state, 'unverified')
    for (const entry of cases) {
      current = entry
      const response = await call('/chat', chatBody('Une question valide'))
      const result = await response.json()
      assert.equal(result.code, entry[2])
      assert.ok(!JSON.stringify(result).includes(testCredential))
      assert.equal(upstreamRequest.url, geminiSettings.AI_API_URL)
      assert.equal(upstreamRequest.headers.Authorization, `Bearer ${testCredential}`)
      assert.equal(upstreamRequest.request.model, geminiSettings.AI_MODEL)
      assert.equal(upstreamRequest.request.max_tokens, 1600)
      assert.equal(upstreamRequest.request.reasoning_effort, 'low')
      assert.equal(upstreamRequest.request.max_completion_tokens, undefined)
      assert.equal(upstreamRequest.request.thinking, undefined)
    }
  })
})

test('le délai serveur annule la requête en attente', async () => {
  const providerRequest = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })
  await withServer({ env: settings, providerRequest, providerTimeout: 20 }, async (call) => {
    const response = await call('/chat', chatBody('Une question valide'))
    assert.equal(response.status, 504)
    assert.equal((await response.json()).code, 'PROVIDER_TIMEOUT')
  })
})