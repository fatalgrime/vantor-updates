import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Exercise the actual effect with a deterministic clock and instrumented canvas.
// These checks catch accidental per-frame rasterization without needing a GPU.
function mosaicHarness() {
  let now = 0;
  let nextId = 1;
  const frames = new Map<number, (time: number) => void>();
  const timers = new Map<number, { at: number; callback: () => void }>();
  const effects: (() => (() => void) | void)[] = [];
  const canvases: any[] = [];
  let intersect: (visible: boolean) => void = () => {};
  function canvas() {
    const listeners = new Map<string, (event: any) => void>();
    const context = {
      fills: 0,
      images: 0,
      rectangles: 0,
      clearRect() {},
      setTransform() {},
      scale() {},
      translate() {},
      beginPath() {},
      roundRect() {},
      fill() {
        this.fills++;
      },
      drawImage() {
        this.images++;
      },
      fillRect() {
        this.rectangles++;
      },
      createLinearGradient() {
        return { addColorStop() {} };
      },
      getImageData(_x: number, _y: number, width: number, height: number) {
        return { data: new Uint8ClampedArray(width * height * 4) };
      },
    };
    const element = {
      width: 1280,
      height: 220,
      context,
      listeners,
      getContext: () => context,
      getBoundingClientRect: () => ({
        width: 1280,
        height: 220,
        left: 0,
        top: 0,
      }),
      addEventListener: (type: string, handler: (event: any) => void) =>
        listeners.set(type, handler),
      removeEventListener: (type: string) => listeners.delete(type),
    };
    canvases.push(element);
    return element;
  }
  const main = canvas();
  const module = {
    exports: {} as { FooterMosaic: (props: { dark: boolean }) => unknown },
  };
  const source = ts.transpileModule(
    readFileSync(
      new URL("../components/footer-mosaic.tsx", import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  vm.runInNewContext(source, {
    module,
    exports: module.exports,
    require(name: string) {
      if (name === "react")
        return {
          useRef: (value: unknown) => ({ current: value }),
          useEffect: (effect: () => (() => void) | void) =>
            effects.push(effect),
        };
      if (name === "react/jsx-runtime")
        return {
          jsx(type: string, props: any) {
            if (type === "canvas") props.ref.current = main;
            return {};
          },
        };
      throw new Error(`Unexpected dependency: ${name}`);
    },
    performance: { now: () => now },
    document: {
      hidden: false,
      createElement: canvas,
      addEventListener() {},
      removeEventListener() {},
    },
    window: {
      devicePixelRatio: 1,
      matchMedia: () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }),
    },
    Image: class {
      naturalWidth = 540;
      naturalHeight = 144;
    },
    Path2D: class {
      roundRect() {}
    },
    ResizeObserver: class {
      constructor(private callback: () => void) {}
      observe() {
        this.callback();
      }
      disconnect() {}
    },
    IntersectionObserver: class {
      constructor(callback: (entries: unknown[]) => void) {
        intersect = (visible) =>
          callback([
            { isIntersecting: visible, intersectionRatio: visible ? 1 : 0 },
          ]);
      }
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame: (callback: (time: number) => void) => {
      const id = nextId++;
      frames.set(id, callback);
      return id;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
    setTimeout: (callback: () => void, delay: number) => {
      const id = nextId++;
      timers.set(id, { at: now + delay, callback });
      return id;
    },
    clearTimeout: (id: number) => timers.delete(id),
  });
  module.exports.FooterMosaic({ dark: true });
  const cleanup = effects[0]();
  return {
    main,
    mask: canvases[1],
    paint: canvases[2],
    backdrop: canvases[3],
    frames,
    timers,
    intersect,
    advance(time: number) {
      now = time;
      for (const [id, timer] of [...timers])
        if (timer.at <= now) {
          timers.delete(id);
          timer.callback();
        }
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback(now);
    },
    cleanup: () => cleanup?.(),
  };
}

test("idle footer frames reuse rasterized tiles and the logo rather than redrawing the grid", () => {
  const scene = mosaicHarness();
  scene.intersect(true);
  const fills = scene.backdrop.context.fills;
  assert.ok(fills > 1000, "the backdrop was built once");
  scene.advance(100);
  scene.advance(200);
  assert.equal(scene.backdrop.context.fills, fills);
  assert.equal(
    scene.main.context.fills,
    0,
    "idle frames do not repaint individual blocks",
  );
  scene.advance(2100);
  scene.advance(2200);
  assert.equal(
    scene.paint.context.rectangles,
    1,
    "the logo gradient is rasterized once",
  );
  scene.advance(2300);
  scene.advance(2400);
  assert.equal(scene.paint.context.rectangles, 1);
  const press = scene.main.listeners.get("pointerdown");
  assert.ok(press);
  press({ clientX: 100, clientY: 80 });
  scene.advance(2500);
  assert.equal(
    scene.paint.context.rectangles,
    2,
    "a palette change repaints the cached logo",
  );
  assert.ok(scene.main.context.fills > 0, "interaction still animates blocks");
  scene.cleanup();
  assert.equal(scene.frames.size, 0);
  assert.equal(scene.timers.size, 0);
  assert.equal(scene.main.listeners.size, 0);
});

test("the two-second logo reveal resets when the footer leaves view and offscreen animation stops", () => {
  const scene = mosaicHarness();
  scene.intersect(true);
  scene.advance(1500);
  assert.equal(scene.paint.context.rectangles, 0);
  scene.intersect(false);
  assert.equal(scene.frames.size, 0);
  assert.equal(scene.timers.size, 0);
  scene.intersect(true);
  scene.advance(3499);
  assert.equal(scene.paint.context.rectangles, 0);
  scene.advance(3500);
  scene.advance(3600);
  assert.equal(scene.paint.context.rectangles, 1);
  scene.cleanup();
});
