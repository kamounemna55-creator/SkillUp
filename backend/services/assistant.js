export const QUESTION_LIMIT = 1600
const ANSWER_LIMIT = 12000
const CONTEXT_LIMIT = 20000
const providerTimeout = 30000
const zaiChatUrl = 'https://api.z.ai/api/paas/v4/chat/completions'
const zaiFreeModel = 'glm-4.7-flash'
const geminiChatUrl = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
const geminiModel = /^gemini-[a-z0-9.-]+$/
const googleHost = /(^|\.)(googleapis\.com|google\.com|ai\.google\.dev)$/

const instructions = `Tu es le tuteur pédagogique de SkillUp. Aide les élèves à comprendre leurs cours, principalement l’informatique. Réponds dans la langue de la dernière question. Ajuste le niveau à celui de l’élève, explique les erreurs de programmation et compare les technologies avec leurs avantages et limites. Présente les étapes et donne un court exemple quand il aide à comprendre. Utilise Markdown pour les titres, listes et blocs de code. Propose des explications adaptées aussi aux adolescents. Évite de collecter des données personnelles ou de demander des secrets. Pour les sujets dangereux, reste dans un cadre éducatif sûr. Signale une incertitude et demande une précision si la question est ambiguë.`

export class AssistantError extends Error {
  constructor(code, status) {
    super(code)
    this.code = code
    this.status = status
  }
}

export function readProviderConfig(env) {
  const provider = env.AI_PROVIDER?.trim()
  const model = env.AI_MODEL?.trim()
  const apiKey = env.AI_API_KEY?.trim()
  const address = env.AI_API_URL?.trim()
  const url = address && URL.canParse(address) ? new URL(address) : null
  const hostname = url?.hostname.replace(/\.$/, '') ?? ''

  const missing = Object.entries({ AI_PROVIDER: provider, AI_API_URL: address, AI_MODEL: model, AI_API_KEY: apiKey })
    .filter(([, value]) => !value).map(([name]) => name)
  if (missing.length) return { error: 'CONFIG_MISSING', missing }

  if (!['zai', 'gemini', 'chat-completions', 'azure-chat-completions'].includes(provider) || url?.protocol !== 'https:' ||
    url.username || url.password || url.search || url.hash || !url.pathname.endsWith('/chat/completions')) {
    return { error: 'CONFIG_INVALID' }
  }
  // La route standard héberge aussi des modèles payants. SkillUp n’envoie que le modèle gratuit sélectionné.
  if ((provider === 'zai' || hostname === 'api.z.ai') && (provider !== 'zai' || url.href !== zaiChatUrl || model !== zaiFreeModel)) {
    return { error: 'CONFIG_INVALID' }
  }
  // Gemini n’est accepté que via l’endpoint compatible OpenAI de Google AI Studio (pas Vertex AI).
  if ((provider === 'gemini' || googleHost.test(hostname) || /gemini/i.test(model)) &&
    (provider !== 'gemini' || url.href !== geminiChatUrl || !geminiModel.test(model))) {
    return { error: 'CONFIG_INVALID' }
  }

  return { provider, model, apiKey, url: url.href }
}

export function validateConversation(body) {
  const { question, history = [] } = body ?? {}
  if (typeof question !== 'string' || !question.trim()) throw new AssistantError('QUESTION_REQUIRED', 400)
  if (question.length > QUESTION_LIMIT) throw new AssistantError('QUESTION_TOO_LONG', 400)
  if (!Array.isArray(history) || history.length > 6) throw new AssistantError('HISTORY_INVALID', 400)

  let length = 0
  for (const turn of history) {
    if (typeof turn?.question !== 'string' || !turn.question.trim() || turn.question.length > QUESTION_LIMIT ||
      typeof turn.answer !== 'string' || !turn.answer.trim() || turn.answer.length > ANSWER_LIMIT) {
      throw new AssistantError('HISTORY_INVALID', 400)
    }
    length += turn.question.length + turn.answer.length
  }
  if (length > CONTEXT_LIMIT) throw new AssistantError('HISTORY_INVALID', 400)
  return { question: question.trim(), history }
}

async function providerError(response, provider) {
  const body = await response.json().catch((error) => {
    if (error instanceof SyntaxError) return null
    throw error
  })
  // Gemini peut renvoyer l’erreur dans un tableau : [{ error: { ... } }].
  const err = Array.isArray(body) ? body[0]?.error : body?.error
  const code = String(err?.code ?? body?.code ?? '').toLowerCase()
  if (provider === 'zai') {
    if (code === '1301') return new AssistantError('CONTENT_FILTERED', 422)
    if (['1211', '1212', '1221', '1222'].includes(code)) return new AssistantError('MODEL_UNAVAILABLE', 502)
    if (['1311', '1315'].includes(code)) return new AssistantError('ACCESS_DENIED', 502)
    if (code === '1305') return new AssistantError('PROVIDER_ERROR', 502)
  }
  if (provider === 'gemini') {
    // Une clé invalide renvoie 400 (API_KEY_INVALID), pas 401.
    const text = JSON.stringify(err ?? '').toLowerCase()
    if (text.includes('api_key_invalid') || text.includes('api key not valid')) return new AssistantError('KEY_INVALID', 502)
    if (err?.status === 'RESOURCE_EXHAUSTED') return new AssistantError('QUOTA_EXCEEDED', 429)
    if (err?.status === 'PERMISSION_DENIED') return new AssistantError('ACCESS_DENIED', 502)
    if (err?.status === 'NOT_FOUND') return new AssistantError('MODEL_UNAVAILABLE', 502)
  }
  if (response.status === 401 || ['invalid_api_key', 'invalidsubscriptionkey'].includes(code)) {
    return new AssistantError('KEY_INVALID', 502)
  }
  if ([402, 429].includes(response.status) || ['insufficient_quota', 'ratelimitreached'].includes(code)) {
    return new AssistantError('QUOTA_EXCEEDED', 429)
  }
  if (response.status === 403) return new AssistantError('ACCESS_DENIED', 502)
  if (response.status === 404 || ['model_not_found', 'deploymentnotfound', 'model_not_available'].includes(code)) {
    return new AssistantError('MODEL_UNAVAILABLE', 502)
  }
  if ([408, 504].includes(response.status)) return new AssistantError('PROVIDER_TIMEOUT', 504)
  if (code === 'content_filter') return new AssistantError('CONTENT_FILTERED', 422)
  return new AssistantError('PROVIDER_ERROR', 502)
}

function generationOptions(provider) {
  if (provider === 'zai') return { max_tokens: 1600, thinking: { type: 'disabled' } }
  // Le raisonnement ne peut pas être désactivé sur Gemini 3 : on le réduit au minimum utile.
  if (provider === 'gemini') return { max_tokens: 1600, reasoning_effort: 'low' }
  return { max_completion_tokens: 1600 }
}

export async function requestAnswer(config, { question, history }, { signal, request = fetch, timeout = providerTimeout }) {
  const deadline = AbortSignal.timeout(timeout)
  const auth = config.provider === 'azure-chat-completions'
    ? { 'api-key': config.apiKey } : { Authorization: `Bearer ${config.apiKey}` }
  const generation = generationOptions(config.provider)
  const messages = [{ role: 'system', content: instructions }, ...history.flatMap((turn) => [
    { role: 'user', content: turn.question }, { role: 'assistant', content: turn.answer },
  ]), { role: 'user', content: question }]

  try {
    const response = await request(config.url, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ model: config.model, messages, ...generation }),
      signal: AbortSignal.any([signal, deadline]),
      redirect: 'error',
    })
    if (!response.ok) throw await providerError(response, config.provider)
    const payload = await response.json()
    const choice = payload?.choices?.[0]
    if (['content_filter', 'sensitive'].includes(choice?.finish_reason)) throw new AssistantError('CONTENT_FILTERED', 422)
    if (choice?.finish_reason === 'network_error') throw new AssistantError('PROVIDER_NETWORK', 502)
    const content = choice?.message?.content
    if (typeof content !== 'string' || !content.trim()) throw new AssistantError('EMPTY_ANSWER', 502)
    return content.trim().replaceAll(config.apiKey, '[information protégée]').slice(0, ANSWER_LIMIT)
  } catch (error) {
    if (error instanceof AssistantError) throw error
    if (deadline.aborted) throw new AssistantError('PROVIDER_TIMEOUT', 504)
    if (error instanceof SyntaxError) throw new AssistantError('PROVIDER_ERROR', 502)
    throw new AssistantError('PROVIDER_NETWORK', 502)
  }
}