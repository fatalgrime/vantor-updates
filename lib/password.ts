import { ActionError } from "./action-result";
import { z } from "zod";
export function validatePassword(password: string) {
  z.string()
    .min(12, "Use at least 12 characters.")
    .max(128, "Password is too long.")
    .parse(password);
  if (Buffer.byteLength(password, "utf8") > 72)
    throw new ActionError(
      "Use a password of at most 72 UTF-8 bytes (fewer characters when using emoji).",
    );
  return password;
}
