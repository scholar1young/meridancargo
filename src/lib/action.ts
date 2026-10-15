import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { AuthError } from "./auth/guards";

export type ActionState = { ok: boolean; message?: string; error?: string; data?: Record<string, string | number | null> } | null;

/** Wraps a server action body with uniform error handling (validation, auth, unexpected). */
export async function safe(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ZodError) {
      const i = e.issues[0];
      return { ok: false, error: `${i.path.length ? i.path.join(".") + ": " : ""}${i.message}` };
    }
    if (e instanceof AuthError) return { ok: false, error: e.message };
    if (e instanceof Error && e.message.startsWith("USER:")) return { ok: false, error: e.message.slice(5) };
    console.error("[action]", e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** Throw a user-facing error from inside safe(). */
export function userError(msg: string): never {
  throw new Error("USER:" + msg);
}

export function formObject(fd: FormData) {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") o[k] = v.trim();
  return o;
}

export const checkbox = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
