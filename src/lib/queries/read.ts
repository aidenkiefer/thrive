/**
 * Result contract for every public query:
 * - the read failed (network, permission, bad column) -> throws PublicReadError
 * - the read worked and nothing matched -> null, or [] for lists
 * Callers can therefore keep the last good page on a failure and still 404 on null.
 */
export class PublicReadError extends Error {
  constructor(source: string, cause: { message: string; code?: string }) {
    super(`Reading ${source} failed: ${cause.message}`, { cause })
    this.name = 'PublicReadError'
  }
}

type Result = { data: unknown; error: { message: string; code?: string } | null }

/** Await a list query. `T` must be the Pick<> type of the columns that were selected. */
export async function readRows<T>(source: string, query: PromiseLike<Result>): Promise<T[]> {
  const { data, error } = await query
  if (error) throw new PublicReadError(source, error)
  return (data ?? []) as T[]
}

/** Await a `.maybeSingle()` query. */
export async function readRow<T>(source: string, query: PromiseLike<Result>): Promise<T | null> {
  const { data, error } = await query
  if (error) throw new PublicReadError(source, error)
  return (data ?? null) as T | null
}
