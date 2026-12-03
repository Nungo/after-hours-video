"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "./useReducedMotion";

const WIDTH = 160;
const HEIGHT = 120;
const FPS = 18;

/** One frame of analogue snow, with a faint rolling band like a detuned set. */
function drawFrame(ctx: CanvasRenderingContext2D, image: ImageData, band: number) {
  const data = image.data;
  for (let y = 0; y < HEIGHT; y++) {
    const inBand = Math.abs(y - band) < 6;
    for (let x = 0; x < WIDTH; x++) {
      const i = (y * WIDTH + x) * 4;
      const v = Math.random() * (inBand ? 255 : 190);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * TV static that fills its parent. Animated at a low frame rate; a single
 * still frame under prefers-reduced-motion. Decorative, so hidden from
 * assistive tech: callers describe what it means in text.
 */
export function Static({ className = "", dim = 1 }: { className?: string; dim?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const image = ctx.createImageData(WIDTH, HEIGHT);
    let band = HEIGHT * 0.3;

    drawFrame(ctx, image, band);
    if (reduced) return;

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 1000 / FPS) return;
      last = t;
      band = (band + 1.5) % (HEIGHT + 12);
      drawFrame(ctx, image, band);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  return (
    <canvas
      ref={ref}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
      className={`block h-full w-full [image-rendering:pixelated] ${className}`}
      style={{ opacity: dim }}
    />
  );
}
