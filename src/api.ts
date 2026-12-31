import { keepAnswer, keptPeriod } from './kept'
import { isNativeApp } from './native/platform'
import { clearSessionToken, saveSessionToken, sessionToken } from './native/session'
import { serverAnswered, serverAwake } from './native/wake'

export type DayTrailUser = {
  id: string
  displayName: string
  email: string
  emailVerifiedAt: string | null
  createdAt: string
  updatedAt: string
}

type UserResponse = {
  user: DayTrailUser
}

// Only returned to the phone app; browsers receive an HttpOnly cookie instead.
type LoginResponse = UserResponse & { sessionToken?: string }

export type AccountActionResponse = {
  message: string
  notificationEmailSent?: boolean
  verificationEmailSent?: boolean
}

type ErrorResponse = {
  code?: string
  error?: string
}

const apiBase = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message: string, readonly status?: number, readonly kind: 'http' | 'network' = 'http', readonly code?: string) {
    super(message)
    this.name = 'ApiError'
  }
}

async function sessionHeaders(): Promise<Record<string, string>> {
  const token = await sessionToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

const credentials: RequestCredentials = isNativeApp ? 'omit' : 'include'

export async function apiRequest<T>(path: string, init: RequestInit = {}) {
  let response: Response
  const period = keptPeriod()
  await serverAwake(apiBase)
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      credentials,
      headers: {
        Accept: 'application/json',
        ...await sessionHeaders(),
        ...init.headers,
      },
    })
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new ApiError('Không thể kết nối đến máy chủ DayTrail.', undefined, 'network')
  }

  serverAnswered()
  if (response.status === 204) return undefined as T

  let body: unknown
  try {
    body = await response.json()
  } catch {
    body = undefined
  }

  if (!response.ok) {
    const message = body && typeof body === 'object' && 'error' in body && typeof (body as ErrorResponse).error === 'string'
      ? (body as ErrorResponse).error as string
      : 'Máy chủ không thể xử lý yêu cầu.'
    const code = body && typeof body === 'object' && 'code' in body && typeof (body as ErrorResponse).code === 'string'
      ? (body as ErrorResponse).code
      : undefined
    throw new ApiError(message, response.status, 'http', code)
  }

  if (!init.method) keepAnswer(path, body, period)
  return body as T
}

export async function apiBlobRequest(path: string, signal?: AbortSignal) {
  let response: Response
  await serverAwake(apiBase)
  try {
    response = await fetch(`${apiBase}${path}`, {
      credentials,
      headers: { Accept: 'image/webp', ...await sessionHeaders() },
      signal,
    })
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new ApiError('Không thể kết nối đến máy chủ DayTrail.', undefined, 'network')
  }

  serverAnswered()
  if (!response.ok) {
    let body: ErrorResponse | undefined
    try {
      body = await response.json() as ErrorResponse
    } catch {
      body = undefined
    }
    throw new ApiError(body?.error ?? 'Máy chủ không thể tải ảnh.', response.status, 'http', body?.code)
  }
  return response.blob()
}

function jsonRequest<T>(path: string, body: Record<string, string>, signal?: AbortSignal) {
  return apiRequest<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
}

export const dayTrailApi = {
  health(signal?: AbortSignal) {
    return apiRequest<{ service: string; status: 'ok' }>('/api/health', { signal })
  },
  ready(signal?: AbortSignal) {
    return apiRequest<{ status: 'ready' }>('/api/ready', { signal })
  },
  async login(email: string, password: string, signal?: AbortSignal) {
    const { sessionToken: token, user } = await jsonRequest<LoginResponse>('/api/auth/login', { email, password }, signal)
    if (token) await saveSessionToken(token)
    return { user }
  },
  async googleEnabled(signal?: AbortSignal) {
    return (await apiRequest<{ enabled: boolean }>('/api/auth/google', { signal })).enabled
  },
  /** The address to open in a browser; `challenge` only for the phone app. */
  googleStartUrl(challenge?: string) {
    return `${apiBase}/api/auth/google/start${challenge ? `?challenge=${challenge}` : ''}`
  },
  googleAppStart() {
    return jsonRequest<{ challenge: string; verifier: string }>('/api/auth/google/app/start', {})
  },
  async googleAppLogin(code: string, verifier: string) {
    const { sessionToken: token, user } = await jsonRequest<LoginResponse>('/api/auth/google/app', { code, verifier })
    if (token) await saveSessionToken(token)
    return { user }
  },
  async logout(signal?: AbortSignal) {
    await jsonRequest<void>('/api/auth/logout', {}, signal)
    await clearSessionToken()
  },
  me(signal?: AbortSignal) {
    return apiRequest<UserResponse>('/api/auth/me', { signal })
  },
  register(displayName: string, email: string, password: string, signal?: AbortSignal) {
    return jsonRequest<UserResponse & { verificationEmailSent: boolean }>('/api/auth/register', { displayName, email, password }, signal)
  },
  requestPasswordReset(email: string, signal?: AbortSignal) {
    return jsonRequest<AccountActionResponse>('/api/auth/password-reset/request', { email }, signal)
  },
  resetPassword(token: string, newPassword: string, signal?: AbortSignal) {
    return jsonRequest<AccountActionResponse>('/api/auth/password-reset/confirm', { token, newPassword }, signal)
  },
  changePassword(currentPassword: string, newPassword: string, signal?: AbortSignal) {
    return jsonRequest<AccountActionResponse>('/api/auth/password/change', { currentPassword, newPassword }, signal)
  },
  resendVerification(signal?: AbortSignal) {
    return jsonRequest<AccountActionResponse>('/api/auth/email-verification/resend', {}, signal)
  },
  /** Returns a full address that works for a few minutes without a session. */
  async createExportLink(signal?: AbortSignal) {
    const { path } = await jsonRequest<{ path: string }>('/api/export', {}, signal)
    return `${apiBase}${path}`
  },
  verifyEmail(token: string, signal?: AbortSignal) {
    return jsonRequest<AccountActionResponse>('/api/auth/email-verification/confirm', { token }, signal)
  },
}
