"use client";

import {
  Suspense,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Button, IconButton, InputAdornment, TextField } from "@mui/material";
import { CloseRounded, SearchRounded } from "@mui/icons-material";
import { searchMaxLength } from "@/lib/search";
import { NavigationProgress } from "./navigation-progress";

function SearchForm({ query = "" }: { query?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(query);
  const input = useRef<HTMLInputElement>(null);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const query = String(
      new FormData(event.currentTarget).get("q") ?? "",
    ).trim();
    if (!query) return;
    const params = new URLSearchParams({ q: query });
    startTransition(() => router.push(`/search?${params}`));
  }

  return (
    <form
      action="/search"
      method="get"
      onSubmit={search}
      role="search"
      aria-label="Site search"
      aria-busy={pending || undefined}
      className="site-search"
    >
      <TextField
        name="q"
        type="search"
        placeholder="Search updates…"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        inputRef={input}
        fullWidth
        required
        slotProps={{
          htmlInput: {
            "aria-label": "Search companies and published updates",
            maxLength: searchMaxLength,
            enterKeyHint: "search",
          },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded fontSize="small" aria-hidden />
              </InputAdornment>
            ),
            endAdornment: value && (
              <InputAdornment position="end">
                <IconButton
                  aria-label="Clear search"
                  type="button"
                  size="small"
                  edge="end"
                  onClick={() => {
                    setValue("");
                    input.current?.focus();
                  }}
                >
                  <CloseRounded fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Button type="submit" size="small">
        Search
      </Button>
      <NavigationProgress active={pending} label="Searching updates" />
    </form>
  );
}

function SearchWithQuery() {
  const params = useSearchParams();
  const path = usePathname();
  const query =
    path === "/search"
      ? (params.get("q")?.slice(0, searchMaxLength) ?? "")
      : "";
  return <SearchForm key={query} query={query} />;
}

export function SiteSearch() {
  return (
    <Suspense fallback={<SearchForm />}>
      <SearchWithQuery />
    </Suspense>
  );
}
