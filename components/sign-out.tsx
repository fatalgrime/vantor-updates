"use client";
import { Button } from "@mui/material";
import { signOut } from "next-auth/react";
export function SignOut() {
  return (
    <Button onClick={() => signOut({ callbackUrl: "/login" })}>Sign out</Button>
  );
}
