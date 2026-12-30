import { db, supabaseKey } from './supabase'

const apiOrigin = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
const coachUrl = import.meta.env.VITE_COACH_URL
const coachPaths: Record<string, string> = {
  '/api/journal/coach/status': '/status',
  '/api/journal/coach': '/journal',
  '/api/journal/practice': '/practice',
  '/api/coach': '/account',
}

export async function apiFetch(path: string, options?: RequestInit) {
  if (coachUrl && coachPaths[path]) {
    const headers = new Headers(options?.headers)
    headers.set('apikey', supabaseKey)
    if (path !== '/api/journal/coach/status') {
      const session = (await db?.auth.getSession())?.data.session
      if (!session) return Response.json({ detail: 'Sign in under Account to use the AI coach.' }, { status: 401 })
      headers.set('Authorization', `Bearer ${session.access_token}`)
    }
    return fetch(coachUrl + coachPaths[path], { ...options, headers })
  }
  return fetch(apiOrigin + path, options)
}
