// Helper respons HTTP untuk server route.

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export const NO_STORE = { 'cache-control': 'private, no-store' }

export function json(data: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: { 'content-type': 'application/json; charset=utf-8', ...init?.headers },
  })
}

/** Ubah error apa pun menjadi respons JSON `{ error }` tanpa membocorkan detail internal. */
export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    // ValidationError & StudentValidationError membawa `fields` berisi pesan per field.
    const fields = 'fields' in err ? (err as { fields: unknown }).fields : undefined
    const body = fields ? { error: err.message, fields } : { error: err.message }
    return json(body, { status: err.status })
  }
  console.error('[api] unexpected error', err)
  return json({ error: 'Terjadi kesalahan di server.' }, { status: 500 })
}

/** Baca body JSON; 400 bila bukan JSON objek. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    throw new HttpError(400, 'Body harus berupa JSON yang valid.')
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Body harus berupa objek JSON.')
  }
  return body as Record<string, unknown>
}
