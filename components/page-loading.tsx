"use client";
import { useEffect, useState } from "react";

import {
  Box,
  CircularProgress,
  Portal,
  Stack,
  Typography,
} from "@mui/material";

export function PageLoading({
  staffPortal = false,
  overlay = false,
}: {
  staffPortal?: boolean;
  overlay?: boolean;
}) {
  return (
    <Box
      sx={{
        display: "grid",
        placeItems: "center",
        p: 3,
        ...(overlay
          ? {
              position: "fixed",
              inset: 0,
              zIndex: (theme) => theme.zIndex.modal - 1,
              bgcolor: "background.default",
            }
          : { minHeight: "min(60vh, 420px)" }),
      }}
    >
      <Stack role="status" spacing={2} alignItems="center" textAlign="center">
        <span className="brand-mark" aria-hidden="true">
          V
        </span>
        <Typography component="span" fontWeight={600} color="text.primary">
          {staffPortal ? "Opening Staff Portal…" : "Loading…"}
        </Typography>
        <CircularProgress size={22} aria-hidden="true" />
      </Stack>
    </Box>
  );
}

export function PageLoadingOverlay({ staffPortal }: { staffPortal?: boolean }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 180);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <Portal>
      <PageLoading staffPortal={staffPortal} overlay />
    </Portal>
  );
}
