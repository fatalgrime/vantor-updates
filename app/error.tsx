"use client";
import { Button } from "@mui/material";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty-state">
      <h1>We couldn’t load this page.</h1>
      <p>
        Please try again. If this continues, contact your Vantor administrator.
      </p>
      <Button onClick={reset} variant="contained">
        Try again
      </Button>
    </div>
  );
}
