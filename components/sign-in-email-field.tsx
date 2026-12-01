"use client";

import { useId, useRef } from "react";
import { Button, TextField } from "@mui/material";
import {
  vantorDomains,
  switchSignInEmailMode,
  updateSignInEmail,
  type SignInEmail,
} from "@/lib/sign-in-email";

export function SignInEmailField({
  value,
  onChange,
  disabled,
  error,
}: {
  value: SignInEmail;
  onChange: (value: SignInEmail) => void;
  disabled?: boolean;
  error?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="sign-in-email">
      <div
        className={
          value.custom
            ? "sign-in-email-inputs"
            : "sign-in-email-inputs with-domain"
        }
      >
        <TextField
          id={`${id}-email`}
          inputRef={input}
          label={value.custom ? "Email address" : "Email username"}
          name="email"
          type={value.custom ? "email" : "text"}
          placeholder={value.custom ? "you@example.com" : "john.doe"}
          value={value.input}
          onChange={(event) =>
            onChange(updateSignInEmail(value, event.target.value))
          }
          autoComplete="username"
          required
          disabled={disabled}
          error={error}
          fullWidth
          slotProps={{
            htmlInput: {
              autoCapitalize: "none",
              inputMode: "email",
              spellCheck: false,
              maxLength: 254,
            },
          }}
        />
        {!value.custom && (
          <TextField
            id={`${id}-domain`}
            label="Domain"
            select
            value={value.domain}
            disabled={disabled}
            onChange={(event) => {
              const domain = vantorDomains.find(
                (value) => value === event.target.value,
              );
              if (domain) onChange({ ...value, domain });
            }}
            slotProps={{ select: { native: true } }}
            fullWidth
          >
            {vantorDomains.map((domain) => (
              <option key={domain} value={domain}>
                @{domain}
              </option>
            ))}
          </TextField>
        )}
      </div>
      <Button
        type="button"
        size="small"
        className="auth-text-button"
        disabled={disabled}
        onClick={() => {
          onChange(
            switchSignInEmailMode({
              ...value,
              input: input.current?.value ?? value.input,
            }),
          );
          input.current?.focus();
        }}
      >
        {value.custom ? "Use a Vantor email" : "Use a non Vantor email"}
      </Button>
    </div>
  );
}
