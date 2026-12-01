export class ActionError extends Error {}
export type ActionResult<T> =
  { ok: true; value: T } | { ok: false; error: string };
export async function unwrap<T>(promise: Promise<ActionResult<T>>): Promise<T> {
  const result = await promise;
  if (!result.ok) throw new Error(result.error);
  return result.value;
}
