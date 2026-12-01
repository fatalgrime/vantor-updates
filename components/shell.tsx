"use client";
import { usePathname } from "next/navigation";
import { Button, IconButton, Tooltip } from "@mui/material";
import {
  DarkModeOutlined,
  LightModeOutlined,
  GridViewRounded,
} from "@mui/icons-material";
import { useAppearance } from "./providers";
import { SiteSearch } from "./site-search";
import { SiteLink as Link } from "./site-link";
import { FooterMosaicLoader } from "./footer-mosaic-loader";
import { CookieNotice } from "./cookie-notice";
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Vantor home">
      <span className="brand-logo">
        <img src="/logo.png" alt="Vantor" width={540} height={144} />
      </span>
      <span className="brand-product">/ updates</span>
    </Link>
  );
}
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { dark, toggle } = useAppearance();
  return (
    <div className={dark ? "app dark" : "app"}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <nav aria-label="Main navigation">
            <Link
              className={path === "/" ? "active" : ""}
              aria-current={path === "/" ? "page" : undefined}
              href="/"
            >
              Overview
            </Link>
            <Link
              className={path.startsWith("/companies") ? "active" : ""}
              aria-current={path === "/companies" ? "page" : undefined}
              href="/companies"
            >
              Companies
            </Link>
          </nav>
          <SiteSearch />
          <div className="header-actions">
            <Tooltip title={dark ? "Light mode" : "Dark mode"}>
              <IconButton
                className="theme-toggle"
                onClick={toggle}
                aria-label="Toggle color theme"
              >
                {dark ? (
                  <LightModeOutlined fontSize="small" />
                ) : (
                  <DarkModeOutlined fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="footer">
        <Brand />
        <div>
          <nav aria-label="Footer navigation">
            <Link href="/terms">Terms of Service</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/sitemap">Sitemap</Link>
            <Link href="/settings">Preferences</Link>
            <Button
              component={Link}
              href="/login"
              staffPortal
              variant="text"
              size="small"
              startIcon={<GridViewRounded fontSize="small" />}
            >
              Staff Portal
            </Button>
          </nav>
          <span>© {new Date().getFullYear()} Vantor</span>
        </div>
      </footer>
      <FooterMosaicLoader dark={dark} />
      <CookieNotice />
    </div>
  );
}
