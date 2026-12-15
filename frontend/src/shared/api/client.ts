const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').replace(/\/+$/, '')

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  token?: string
}

const messages: Record<number, string> = {
  0: 'Не удалось связаться с сервером.',
  401: 'Требуется авторизация.',
  403: 'Доступ запрещён.',
  404: 'Данные не найдены.',
  409: 'Конфликт данных.',
  413: 'Слишком большой объём данных.',
  422: 'Проверь заполненные поля.',
  429: 'Слишком много запросов. Попробуй позже.',
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail?: unknown,
    public retryAfter?: number,
  ) {
    super(messages[status] ?? 'Ошибка сервера.')
    this.name = 'ApiError'
  }
}

function readError(response: Response, detail: unknown) {
  // FastAPI может вернуть введённый пароль в поле input. Оставляем только описание ошибки.
  if (Array.isArray(detail)) {
    detail = detail.map((error) => ({ loc: error?.loc, msg: error?.msg }))
  }

  const delay = response.headers.get('Retry-After')
  if (response.status === 429 && delay && /^\d+$/.test(delay)) {
    return new ApiError(429, detail, Number(delay))
  }
  return new ApiError(response.status, detail)
}

export async function apiRequest<T = unknown>(path: string, options: RequestOptions = {}): Promise<T | undefined> {
  const headers = new Headers({ Accept: 'application/json' })
  if (options.token) headers.set('Authorization', 'Bearer ' + options.token)
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')

  const url = baseUrl + '/' + path.replace(/^\/+/, '')
  const body = JSON.stringify(options.body)
  let response: Response
  let text: string
  try {
    response = await fetch(url, { method: options.method ?? 'GET', headers, body })
    if (response.status === 204) return undefined
    text = await response.text()
  } catch {
    throw new ApiError(0)
  }

  let data
  try {
    data = JSON.parse(text)
  } catch {
    // Даже при ответе без JSON сохраняем статус и Retry-After.
    throw readError(response, undefined)
  }
  if (!response.ok) throw readError(response, data?.detail)
  return data
}
