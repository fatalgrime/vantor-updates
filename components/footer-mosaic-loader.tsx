"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";

export function FooterMosaicLoader({ dark }: { dark: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [Mosaic, setMosaic] = useState<ComponentType<{ dark: boolean }> | null>(
    null,
  );
  useEffect(() => {
    if (!host.current) return;
    let disposed = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        import("./footer-mosaic")
          .then(({ FooterMosaic }) => {
            if (!disposed) setMosaic(() => FooterMosaic);
          })
          .catch(() => {
            /* A decorative animation must not prevent page use. */
          });
      },
      { rootMargin: "240px" },
    );
    observer.observe(host.current);
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, []);
  return (
    <div ref={host}>
      {Mosaic ? (
        <Mosaic dark={dark} />
      ) : (
        <div className="footer-mosaic" aria-hidden="true" />
      )}
    </div>
  );
}
