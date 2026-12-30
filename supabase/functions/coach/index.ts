import { z } from 'npm:zod@4.6.7'

const model = Deno.env.get('NVIDIA_MODEL') || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
const key = Deno.env.get('NVIDIA_API_KEY')
const supabaseUrl = Deno.env.get('SUPABASE_URL')
const publicKey = Deno.env.get('SUPABASE_ANON_KEY')!
const cors = {
  'Access-Control-Allow-Origin': 'https://thephoenixdsmyt-sys.github.io',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const message = z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(5000) })
const chat = z.object({ messages: z.array(message).min(1).max(12) })
const journal = chat.extend({
  through: z.iso.date(),
  days: z.number().int().min(1).max(30),
  categories: z.array(z.object({
    category: z.string().max(50),
    unit: z.string().max(60),
    planned_total: z.number().nullable(),
    recorded_total: z.number().nullable(),
    plans: z.number().int().nonnegative(),
    results: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
  })).max(100),
  has_roadmap: z.boolean().default(false),
  revision_context: z.object({
    title: z.string().max(100),
    deadline: z.iso.date().nullable().optional(),
    session_minutes: z.number().int().min(1).max(180).nullable().optional(),
    weekdays_only: z.boolean().optional(),
    quiz_topic: z.enum(['Java', 'Python', 'Programming', 'Aptitude']).nullable().optional(),
  }).nullable().optional(),
})
const goal = z.object({
  title: z.string().trim().min(1).max(100),
  steps: z.array(z.object({
    title: z.string().trim().min(1).max(120),
    minutes: z.number().int().min(5).max(180),
    details: z.string().max(450).default(''),
    kind: z.enum(['stage', 'project']).default('stage'),
  })).min(2).max(12),
})
const goalOptions = z.object({
  deadline: z.iso.date().nullable().optional(),
  session_minutes: z.number().int().min(1).max(180).optional(),
  weekdays_only: z.boolean().default(false),
  quiz_topic: z.enum(['Java', 'Python', 'Programming', 'Aptitude']).optional(),
})
const practice = z.object({
  subject: z.string().min(1).max(200),
  milestone: z.string().max(300),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  count: z.union([z.literal(3), z.literal(5), z.literal(10)]),
  review: z.array(z.string().max(600)).max(5),
  avoid: z.array(z.string().max(500)).max(20),
})
const lesson = z.object({
  example: z.string().min(5).max(1200),
  exercise: z.string().min(5).max(1200),
  questions: z.array(z.object({
    question: z.string().min(5).max(500),
    options: z.array(z.string().trim().min(1).max(500)).length(3),
    correct: z.number().int().min(0).max(2),
    explanation: z.string().min(5).max(600),
  })).min(3).max(10),
})

const limits = new Map<string, number[]>()
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors })
const error = (detail: string, status: number) => json({ detail }, status)

class ProviderError extends Error {
  constructor(readonly status: number) {
    super('NVIDIA request failed')
  }
}

async function complete(instruction: string, messages: z.infer<typeof message>[], maxTokens: number, timeout = 30_000, jsonMode = false) {
  const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: instruction }, ...messages],
      max_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false },
      ...(jsonMode && { response_format: { type: 'json_object' }, temperature: 0.2 }),
    }),
    signal: AbortSignal.timeout(timeout),
  })
  if (!response.ok) throw new ProviderError(response.status)
  const content = (await response.json()).choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) throw new Error('Empty completion')
  return content.trim()
}

function parseObject(text: string): unknown {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    return null
  }
}

const goalFormat = 'Return one JSON object with the roadmap as the whole response. ' +
  'Use top-level title and steps fields. Provide 2–12 practical steps, each with title, minutes (integer 5–180), ' +
  'details (up to 450 characters of concrete instructions), and kind ("stage" or "project"). ' +
  'Keep any requested milestone count where possible and mark a final project as "project". ' +
  'Only when applicable include deadline (YYYY-MM-DD), session_minutes (integer 1–180), weekdays_only (boolean), ' +
  'and quiz_topic (exactly "Java", "Python", "Programming", or "Aptitude"). Do not add Markdown or explanatory prose outside the JSON.'

function parseGoal(answer: string) {
  const value = parseObject(answer)
  const milestones = goal.safeParse(value)
  if (!milestones.success) return null
  const fields = value as Record<string, unknown>
  const options = Object.fromEntries(Object.entries(goalOptions.shape).flatMap(([name, schema]) => {
    const field = schema.safeParse(fields[name])
    return field.success && field.data !== undefined ? [[name, field.data]] : []
  }))
  return { ...milestones.data, ...options }
}

function requestedGoalOptions(question: string) {
  const minutes = question.match(/\b([1-9]\d{0,2})\s*(?:minutes?|mins?)\s*(?:(?:each|per|a|every)\s*(?:week\s*day|day)|daily|\/day)\b/i)
  const dailyMinutes = minutes ? Number(minutes[1]) : undefined
  const weekdaysOnly = /\b(?:weekdays? only|each weekday|every weekday|on weekdays|monday through friday)\b/i.test(question)
    || Boolean(minutes && /weekday/i.test(minutes[0]))
  return {
    ...(dailyMinutes && dailyMinutes <= 180 && { session_minutes: dailyMinutes }),
    ...(weekdaysOnly && { weekdays_only: true }),
  }
}

async function journalReply(input: z.infer<typeof journal>) {
  const { messages } = input
  const latest = messages.at(-1)!.content
  const revision = input.has_roadmap && /\b(revise|easier|simpler|shorter|adjust|update|change|instead|less time|more time)\b/i.test(latest)
  const wantsGoal = revision || /\b(roadmap|learn(?:ing)?|milestones?|curriculum|syllabus|study plan|practice plan|course outline|goal)\b/i.test(latest)
  const instruction = 'You are Life Twin, a student learning coach. Answer in the user’s language and never invent personal facts. ' +
    'If asked for SQL examples, use the built-in students(id,name) and scores(student_id,subject,points) tables. '
  if (!wantsGoal) {
    const content = await complete(instruction + 'Answer directly in Markdown.', messages, 700)
    return { role: 'assistant', content, goal: null, revision: false, roadmap_unavailable: false }
  }
  const roadmapPrompt = instruction + goalFormat +
    (revision ? ' Return the complete revised roadmap and change only what the user requests.' : '')
  let proposal
  try {
    proposal = parseGoal(await complete(roadmapPrompt, messages, 2600, 27_000, true))
  } catch (failure) {
    // A model override may reject JSON mode. Preserve the prompt-only path for it.
    if (!(failure instanceof ProviderError) || ![400, 422].includes(failure.status)) throw failure
  }
  if (!proposal) {
    proposal = parseGoal(await complete(roadmapPrompt, messages, 2600, 15_000))
  }
  if (!proposal) return error('NVIDIA returned an incomplete roadmap. Try asking for a specific topic and number of milestones.', 502)
  return {
    role: 'assistant', content: proposal.title, goal: { ...proposal, ...requestedGoalOptions(latest) },
    revision, roadmap_unavailable: false,
  }
}

async function practiceReply(input: z.infer<typeof practice>) {
  const instruction = 'Create a lesson at the requested difficulty. Use the review topics and avoid repeating the supplied questions. ' +
    'Return only JSON with strings example (worked example) and exercise (hands-on task with inputs and expected output), and exactly the requested number of questions. ' +
    'Each question has question, three distinct options, correct (zero-based index), and explanation. ' +
    'For SQL use SQLite students(id,name) rows (1,Ada),(2,Ravi),(3,Mei) and scores(student_id,subject,points) rows (1,Math,90),(2,Math,75),(1,Art,80).'
  const avoid = new Set(input.avoid.map((item) => item.trim().toLowerCase()))
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await complete(instruction, [{ role: 'user', content: JSON.stringify(input) }], 5000)
    const result = lesson.safeParse(parseObject(text))
    if (!result.success || result.data.questions.length !== input.count) continue
    const titles = result.data.questions.map((item) => item.question.trim().toLowerCase())
    if (new Set(titles).size === input.count && !titles.some((title) => avoid.has(title)) &&
        result.data.questions.every((item) => new Set(item.options.map((option) => option.toLowerCase())).size === 3)) return result.data
  }
  throw new Error('Invalid practice set')
}

Deno.serve(async (request) => {
  const path = new URL(request.url).pathname.split('/').at(-1)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (path === 'status' && request.method === 'GET') return json({ configured: Boolean(key), model: key ? model : null })
  if (request.method !== 'POST' || !['journal', 'practice', 'account'].includes(path ?? '')) return error('Not found.', 404)
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return error('Sign in under Account to use the AI coach.', 401)

  try {
    const headers = { apikey: publicKey, Authorization: authorization }
    const auth = await fetch(`${supabaseUrl}/auth/v1/user`, { headers, signal: AbortSignal.timeout(10_000) })
    if (!auth.ok) return error('Your session has expired. Sign in again.', 401)
    const user = await auth.json()
    if (!user.email_confirmed_at) return error('Confirm your email before using the AI coach.', 403)
    if (!key) return error('The hosted coach is waiting for its NVIDIA configuration.', 503)

    const body = await request.text()
    if (body.length > 85_000) return error('The request is too large.', 413)
    let input: unknown
    try {
      input = JSON.parse(body)
    } catch {
      return error('Invalid JSON request.', 400)
    }
    const parsed = path === 'practice' ? practice.safeParse(input)
      : path === 'journal' ? journal.safeParse(input) : chat.safeParse(input)
    if (!parsed.success || ('messages' in parsed.data && parsed.data.messages.at(-1)?.role !== 'user')) {
      return error('Check your question and try again.', 422)
    }

    const now = Date.now()
    for (const [id, entries] of limits) {
      if (entries.at(-1)! <= now - 60_000) limits.delete(id)
    }
    const recent = (limits.get(user.id) ?? []).filter((time) => time > now - 60_000)
    if (recent.length >= 5 || limits.size >= 1000 && !limits.has(user.id)) return error('Please wait a minute before trying again.', 429)
    limits.set(user.id, [...recent, now])

    if ('subject' in parsed.data) return json(await practiceReply(parsed.data))
    if ('categories' in parsed.data) {
      const reply = await journalReply(parsed.data)
      return reply instanceof Response ? reply : json(reply)
    }
    const content = await complete(
      'You are a student growth coach. Answer the question and avoid making unsupported claims about the user.',
      parsed.data.messages, 1200,
    )
    return json({ role: 'assistant', content })
  } catch (failure) {
    if (failure instanceof ProviderError && failure.status === 429) return error('NVIDIA is busy. Try again shortly.', 429)
    if (failure instanceof Error && failure.name === 'TimeoutError') return error('NVIDIA took too long to respond. Try a shorter question or try again in a moment.', 504)
    return error('The coach could not provide a response. Please try again.', 502)
  }
})
