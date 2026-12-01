"use client";

import { useEffect, useRef } from "react";

/** A decorative tile field sampled from the actual brand artwork. */
export function FooterMosaic({ dark }: { dark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const revealedRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const logo = new Image();
    const logoMask = document.createElement("canvas");
    const logoPaint = document.createElement("canvas");
    const background = document.createElement("canvas");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = false;
    let disposed = false;
    let width = 0;
    let height = 0;
    let lastPaint = -Infinity;
    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    let revealAt = revealedRef.current ? -Infinity : Infinity;
    let hue = 218;
    let paintedHue: number | undefined;
    let backgroundHue: number | undefined;
    let pointer: { x: number; y: number; at: number } | null = null;
    let ripples: { x: number; y: number; at: number; hue: number }[] = [];
    let tiles: { x: number; y: number; seed: number; shape: Path2D }[] = [];
    let pitch = 8;

    function draw(time: number) {
      if (!context || !canvas) return;
      context.clearRect(0, 0, width, height);
      const reveal = Number.isFinite(revealAt)
        ? motion.matches
          ? 1
          : Math.min(1, Math.max(0, (time - revealAt) / 1000))
        : revealAt === -Infinity
          ? 1
          : 0;
      ripples = ripples.filter((ripple) => time - ripple.at < 1500);
      const backdrop = background.getContext("2d");
      if (backdrop && backgroundHue !== hue) {
        backdrop.clearRect(0, 0, width, height);
        for (const tile of tiles) {
          const alpha =
            (0.1 + tile.seed * 0.08) *
            Math.min(1, (tile.y + 20) / 65) *
            (tile.seed > 0.08 ? 1 : 0);
          const tileHue = hue + Math.sin(tile.x / 180 + tile.y / 90) * 24;
          backdrop.fillStyle = `hsla(${tileHue},32%,${dark ? 53 : 64}%,${alpha})`;
          backdrop.fill(tile.shape);
        }
        backgroundHue = hue;
      }
      context.globalAlpha =
        (1 - reveal * 0.25) *
        (motion.matches ? 1 : 0.94 + Math.sin(time / 1600) * 0.06);
      context.drawImage(background, 0, 0, width, height);
      context.globalAlpha = 1;
      const pointerFade = pointer
        ? motion.matches
          ? 1
          : Math.max(0, 1 - (time - pointer.at) / 900)
        : 0;
      // Idle frames composite two cached images. Only interactions visit tiles.
      if (pointerFade > 0 || (!motion.matches && ripples.length > 0))
        for (const tile of tiles) {
          let energy =
            pointer &&
            pointerFade > 0 &&
            Math.abs(tile.x - pointer.x) < 110 &&
            Math.abs(tile.y - pointer.y) < 110
              ? Math.max(
                  0,
                  1 - Math.hypot(tile.x - pointer.x, tile.y - pointer.y) / 110,
                ) * pointerFade
              : 0;
          let tileHue =
            hue +
            Math.sin(
              tile.x / 180 + tile.y / 90 + (motion.matches ? 0 : time / 4000),
            ) *
              24;
          for (const ripple of ripples) {
            if (motion.matches) continue;
            const age = (time - ripple.at) / 1500;
            const distance = Math.hypot(tile.x - ripple.x, tile.y - ripple.y);
            const ring =
              Math.max(0, 1 - Math.abs(distance - age * 540) / 55) * (1 - age);
            if (ring > energy) {
              energy = ring;
              tileHue = ripple.hue + distance / 9;
            }
          }
          if (energy < 0.005) continue;
          const opacity = Math.min(1, energy * 0.65);
          const saturation = 32 + energy * 25;
          const lightness = dark ? 53 + energy * 10 : 64 - energy * 15;
          context.fillStyle = `hsla(${tileHue},${saturation}%,${lightness}%,${opacity})`;
          const lift = motion.matches ? 0 : energy * 3;
          if (lift > 0) context.translate(0, -lift);
          context.fill(tile.shape);
          if (lift > 0) context.translate(0, lift);
        }

      // This mask contains only whole tiles sampled from the original logo.
      const paint = logoPaint.getContext("2d");
      if (reveal > 0 && paint && logoMask.width) {
        // The logo's gradient changes only on interaction or resize; reuse its
        // pixels instead of compositing several full-resolution layers per frame.
        if (paintedHue !== hue) {
          paint.clearRect(0, 0, logoPaint.width, logoPaint.height);
          paint.globalCompositeOperation = "source-over";
          paint.drawImage(logoMask, 0, 0);
          paint.globalCompositeOperation = "source-in";
          const gradient = paint.createLinearGradient(
            0,
            0,
            logoPaint.width,
            logoPaint.height * 0.3,
          );
          gradient.addColorStop(
            0,
            `hsl(${hue + 10}, ${dark ? 65 : 70}%, ${dark ? 83 : 35}%)`,
          );
          gradient.addColorStop(
            0.5,
            `hsl(${hue}, ${dark ? 70 : 75}%, ${dark ? 92 : 42}%)`,
          );
          gradient.addColorStop(
            1,
            `hsl(${hue - 16}, ${dark ? 65 : 70}%, ${dark ? 75 : 32}%)`,
          );
          paint.fillStyle = gradient;
          paint.fillRect(0, 0, logoPaint.width, logoPaint.height);
          paint.globalCompositeOperation = "source-over";
          paintedHue = hue;
        }
        context.globalAlpha = reveal;
        context.drawImage(logoPaint, 0, 0, width, height);
        context.globalAlpha = 1;
      }
    }

    function tick(time: number) {
      if (time - lastPaint >= 1000 / 30) {
        draw(time);
        lastPaint = time;
      }
      frame = requestAnimationFrame(tick);
    }

    function syncAnimation() {
      cancelAnimationFrame(frame);
      draw(performance.now());
      if (visible && !motion.matches && !document.hidden)
        frame = requestAnimationFrame(tick);
    }

    function syncVisibility() {
      clearTimeout(revealTimer);
      if (visible && !document.hidden && !revealedRef.current) {
        revealTimer = setTimeout(() => {
          revealedRef.current = true;
          revealAt = performance.now();
          syncAnimation();
        }, 2000);
      }
      syncAnimation();
    }

    function move(event: PointerEvent) {
      if (!canvas) return;
      const bounds = canvas.getBoundingClientRect();
      pointer = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
        at: performance.now(),
      };
      if (motion.matches) draw(performance.now());
    }

    function press(event: PointerEvent) {
      move(event);
      hue = (hue + 47) % 360;
      if (pointer) ripples = [...ripples.slice(-7), { ...pointer, hue }];
      if (motion.matches) draw(performance.now());
    }

    function leave() {
      if (motion.matches) {
        pointer = null;
        draw(performance.now());
      }
    }

    function resize() {
      if (!canvas || !context) return;
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      if (width <= 0 || height <= 0) return;
      pitch = width < 650 ? 5 : Math.max(8, Math.ceil(width / 320));
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      logoMask.width = logoPaint.width = canvas.width;
      logoMask.height = logoPaint.height = canvas.height;
      background.width = canvas.width;
      background.height = canvas.height;
      background.getContext("2d")?.setTransform(ratio, 0, 0, ratio, 0, 0);
      backgroundHue = undefined;
      paintedHue = undefined;
      const columns = Math.ceil(width / pitch);
      const rows = Math.ceil(height / pitch);
      const sample = document.createElement("canvas");
      sample.width = columns;
      sample.height = rows;
      const sampler = sample.getContext("2d", { willReadFrequently: true });
      const mask = logoMask.getContext("2d");
      if (!sampler || !mask) return;
      mask.scale(ratio, ratio);
      if (logo.naturalWidth) {
        const logoWidth = Math.min(
          650,
          width * 0.8,
          ((height - 64) * logo.naturalWidth) / logo.naturalHeight,
        );
        const logoHeight = (logoWidth * logo.naturalHeight) / logo.naturalWidth;
        sampler.drawImage(
          logo,
          (width - logoWidth) / 2 / pitch,
          (height - logoHeight) / 2 / pitch,
          logoWidth / pitch,
          logoHeight / pitch,
        );
      }
      const pixels = sampler.getImageData(0, 0, columns, rows).data;
      tiles = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          // Mix both coordinates so missing tiles never repeat in long stripes.
          let hash =
            Math.imul(col + 1, 0x9e3779b1) ^ Math.imul(row + 1, 0x85ebca77);
          hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
          hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
          const seed = ((hash ^ (hash >>> 16)) >>> 0) / 0x100000000;
          const shape = new Path2D();
          shape.roundRect(col * pitch, row * pitch, pitch - 2, pitch - 2, 2);
          tiles.push({ x: col * pitch, y: row * pitch, seed, shape });
          if (pixels[(row * columns + col) * 4 + 3] >= 110) {
            mask.beginPath();
            mask.roundRect(
              col * pitch,
              row * pitch,
              pitch - 2,
              pitch - 2,
              Math.min(1.5, (pitch - 2) / 4),
            );
            mask.fill();
          }
        }
      }
      syncAnimation();
    }

    logo.onload = () => {
      if (!disposed) resize();
    };
    logo.src = "/logo.png";
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const intersection = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.35;
        syncVisibility();
      },
      { threshold: [0, 0.35] },
    );
    intersection.observe(canvas);
    motion.addEventListener("change", syncAnimation);
    document.addEventListener("visibilitychange", syncVisibility);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", press);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointercancel", leave);
    return () => {
      disposed = true;
      clearTimeout(revealTimer);
      cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      motion.removeEventListener("change", syncAnimation);
      document.removeEventListener("visibilitychange", syncVisibility);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", press);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointercancel", leave);
    };
  }, [dark]);

  return (
    <div className="footer-mosaic" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
