import axios from 'axios'

const client = axios.create({ baseURL: '/api/assistant', timeout: 35000 })

const messages = {
  BACKEND_OFFLINE: 'Le serveur de SkillUp ne répond pas. Lancez le backend puis réessayez.',
  CONFIG_MISSING: 'Le backend fonctionne. L’établissement doit configurer un fournisseur cloud, son modèle et une clé autorisée.',
  CONFIG_INVALID: 'La configuration du fournisseur est incomplète ou incorrecte. Faites vérifier les paramètres côté serveur.',
  PROVIDER_INCOMPATIBLE: 'Ce fournisseur ou ce modèle ne convient pas au public de SkillUp. Faites sélectionner un service autorisé par l’établissement.',
  KEY_INVALID: 'Le fournisseur a rejeté la clé API. Faites vérifier la clé côté serveur.',
  ACCESS_DENIED: 'Le fournisseur refuse l’accès. Faites vérifier les autorisations du service.',
  MODEL_UNAVAILABLE: 'Le modèle configuré est introuvable ou indisponible.',
  QUOTA_EXCEEDED: 'Le quota ou la capacité du fournisseur est atteint. Réessayez plus tard ou consultez les limites du compte.',
  PROVIDER_NETWORK: 'Le backend ne parvient pas à joindre le fournisseur. Réessayez dans un instant.',
  PROVIDER_TIMEOUT: 'La réponse a dépassé le délai d’attente. Vous pouvez réessayer.',
  EMPTY_ANSWER: 'Le fournisseur a renvoyé une réponse vide. Réessayez ou reformulez la question.',
  CONTENT_FILTERED: 'Le fournisseur a filtré la réponse. Essayez de reformuler la question.',
  PROVIDER_ERROR: 'Le fournisseur rencontre un problème. Réessayez dans un instant.',
  QUESTION_REQUIRED: 'Saisissez une question.',
  QUESTION_TOO_LONG: 'Limitez votre question à 1 600 caractères.',
  CHECK_IN_PROGRESS: 'Une vérification du fournisseur est déjà en cours.',
  ORIGIN_DENIED: 'Le backend n’autorise pas cette adresse. Ouvrez l’application via l’adresse affichée par Vite.',
  HISTORY_INVALID: 'Le contexte de la conversation est invalide. Vous pouvez démarrer une nouvelle conversation.',
  REQUEST_TOO_LARGE: 'La conversation envoyée est trop volumineuse. Commencez une nouvelle conversation.',
}

export function assistantMessage(code, missing) {
  if (code === 'CONFIG_MISSING' && missing?.length === 1 && missing[0] === 'AI_API_KEY') {
    return 'Ajoutez la clé API du fournisseur dans backend/.env, puis redémarrez le backend.'
  }
  return messages[code] ?? 'Une erreur est survenue. Réessayez dans un instant.'
}

async function call(method, url, signal, data) {
  try {
    const response = await client.request({ method, url, signal, data })
    if (response.data && typeof response.data === 'object') return response.data
    throw Object.assign(new Error(assistantMessage('BACKEND_OFFLINE')), { code: 'BACKEND_OFFLINE' })
  } catch (error) {
    if (signal.aborted) throw error
    let code = error.response?.data?.code
    if (!code) {
      if (['ETIMEDOUT', 'ECONNABORTED'].includes(error.code)) code = 'PROVIDER_TIMEOUT'
      else if (error.code === 'BACKEND_OFFLINE' || !error.response || error.response.status >= 500) code = 'BACKEND_OFFLINE'
      else code = 'SERVER_ERROR'
    }
    const availability = error.response?.data?.availability
    throw Object.assign(new Error(assistantMessage(code, availability?.missing)), { code, availability })
  }
}

export const getAssistantStatus = (signal) => call('get', '/status', signal)
export const checkAssistant = (signal) => call('post', '/check', signal)
export const sendQuestion = (question, history, signal) => call('post', '/chat', signal, { question, history })
