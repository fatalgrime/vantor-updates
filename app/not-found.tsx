import { SiteLink as Link } from "@/components/site-link";
import { ArrowBackRounded, FindInPageOutlined } from "@mui/icons-material";
import { Button, Paper } from "@mui/material";

export default function NotFound() {
  return (
    <section
      className="page-container not-found-page"
      aria-labelledby="not-found-title"
    >
      <Paper className="not-found-card" variant="outlined">
        <div className="not-found-status">
          <span className="not-found-icon">
            <FindInPageOutlined aria-hidden />
          </span>
          <span>404</span>
        </div>
        <h1 id="not-found-title">Page not found</h1>
        <p>The link may be outdated, or the page may have moved.</p>
        <div className="not-found-actions">
          <Button
            component={Link}
            href="/"
            variant="contained"
            startIcon={<ArrowBackRounded />}
          >
            Back to updates
          </Button>
          <Button component={Link} href="/companies" variant="outlined">
            Browse companies
          </Button>
        </div>
      </Paper>
    </section>
  );
}
