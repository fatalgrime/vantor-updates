"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ThemeProvider, createTheme, CssBaseline } from "@mui/material";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { PreferredNamesProvider } from "./preferred-name";
const Appearance = createContext({ dark: false, toggle: () => {} });
export const useAppearance = () => useContext(Appearance);
export function Providers({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    try {
      setDark(localStorage.getItem("vantor-theme") === "dark");
    } catch {
      // Browser storage can be disabled.
    }
  }, []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    try {
      localStorage.setItem("vantor-theme", next ? "dark" : "light");
    } catch {
      // The theme can still change for this session.
    }
  };
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: dark ? "dark" : "light",
          primary: { main: dark ? "#8eafff" : "#203c78" },
          background: {
            default: dark ? "#0e1626" : "#f7f9fc",
            paper: dark ? "#172238" : "#fff",
          },
          text: {
            primary: dark ? "#edf1fa" : "#17243d",
            secondary: dark ? "#a8b7d0" : "#68758a",
          },
        },
        typography: {
          fontFamily: 'var(--font-montserrat), "Segoe UI", Arial, sans-serif',
          button: { textTransform: "none", fontWeight: 600 },
          h1: { fontWeight: 600 },
          h2: { fontWeight: 600 },
        },
        shape: { borderRadius: 5 },
        components: {
          MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: { root: { borderRadius: 4, padding: "8px 16px" } },
          },
          MuiTextField: {
            defaultProps: { size: "small", variant: "outlined" },
          },
          MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
          MuiDialog: {
            defaultProps: { slotProps: { paper: { elevation: 0 } } },
            styleOverrides: {
              paper: ({ theme }) => ({
                "--dialog-gutter": "24px",
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 12,
                boxShadow: theme.shadows[8],
                "& > form:has(> .MuiDialogContent-root)": {
                  display: "flex",
                  flexDirection: "column",
                  minHeight: 0,
                },
                [theme.breakpoints.down("sm")]: {
                  "--dialog-gutter": "16px",
                  "&:not(.MuiDialog-paperFullScreen)": {
                    margin: 12,
                    maxHeight: "calc(100% - 24px)",
                    "&.MuiDialog-paperFullWidth": {
                      width: "calc(100% - 24px)",
                    },
                  },
                },
              }),
            },
          },
          MuiDialogTitle: {
            styleOverrides: {
              root: {
                padding: "18px var(--dialog-gutter) 0",
                fontSize: "1.125rem",
                fontWeight: 650,
                lineHeight: 1.4,
              },
            },
          },
          MuiDialogContent: {
            styleOverrides: {
              root: {
                padding: "16px var(--dialog-gutter)",
                minHeight: 0,
                "& > p:first-child": { marginTop: 0 },
                "& > p:last-child": { marginBottom: 0 },
                ".MuiDialogTitle-root + &": { paddingTop: 16 },
              },
            },
          },
          MuiDialogActions: {
            styleOverrides: {
              root: ({ theme }) => ({
                padding: "10px var(--dialog-gutter)",
                flexShrink: 0,
                borderTop: `1px solid ${theme.palette.divider}`,
                flexWrap: "wrap",
                gap: 8,
                "& > :not(style) ~ :not(style)": { marginLeft: 0 },
              }),
            },
          },
        },
      }),
    [dark],
  );
  return (
    <AppRouterCacheProvider>
      <Appearance.Provider value={{ dark, toggle }}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <PreferredNamesProvider>{children}</PreferredNamesProvider>
        </ThemeProvider>
      </Appearance.Provider>
    </AppRouterCacheProvider>
  );
}
