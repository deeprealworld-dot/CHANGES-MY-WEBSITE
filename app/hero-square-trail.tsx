"use client";

import { useEffect, useRef } from "react";

// Matches the 40px grid drawn by .hero-grid, so lit squares fill its cells exactly.
const CELL = 40;
// Two depths of navy, as "r,g,b" so the alpha can change per frame.
const COLORS = ["23,42,104", "30,58,138"];
const PEAK_ALPHA = 0.8;
// The headline is navy too, so squares behind words stay faint enough to read over.
const TEXT_ALPHA = 0.13;
const FADE_MS = 1100;

type LitCell = { col: number; row: number; color: string; alpha: number; litAt: number };

// Lights the hero grid square under the mouse and lets a trail fade out behind it.
export function HeroSquareTrail() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !section || !context) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const cells = new Map<string, LitCell>();
    let frame = 0;
    let lastPoint: { x: number; y: number } | null = null;
    // Cells with words over them, measured line by line when the mouse arrives.
    let textCells = new Set<string>();

    const findTextCells = () => {
      const origin = section.getBoundingClientRect();
      const range = document.createRange();
      textCells = new Set();
      section.querySelectorAll("h1, p, a:not(.primary-cta)").forEach((element) => {
        range.selectNodeContents(element);
        for (const line of range.getClientRects()) {
          const lastCol = Math.floor((line.right - origin.left) / CELL);
          const lastRow = Math.floor((line.bottom - origin.top) / CELL);
          for (let col = Math.floor((line.left - origin.left) / CELL); col <= lastCol; col += 1) {
            for (let row = Math.floor((line.top - origin.top) / CELL); row <= lastRow; row += 1) textCells.add(`${col}:${row}`);
          }
        }
      });
    };

    const resize = () => {
      // One canvas pixel per CSS pixel: the squares are flat rectangles, so there is nothing to sharpen
      // and a high-density canvas would only add pixels to clear and upload every frame.
      canvas.width = section.clientWidth;
      canvas.height = section.clientHeight;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(section);

    const draw = (now: number) => {
      context.clearRect(0, 0, section.clientWidth, section.clientHeight);
      for (const [key, cell] of cells) {
        const age = (now - cell.litAt) / FADE_MS;
        if (age >= 1) {
          cells.delete(key);
          continue;
        }
        context.fillStyle = `rgba(${cell.color},${cell.alpha * (1 - age) ** 1.6})`;
        // Inset by the 1px grid line so the square sits inside its cell.
        context.fillRect(cell.col * CELL + 1, cell.row * CELL + 1, CELL - 1, CELL - 1);
      }
      // Stop animating once every square has faded out.
      frame = cells.size > 0 ? requestAnimationFrame(draw) : 0;
    };

    const light = (x: number, y: number, now: number) => {
      const col = Math.floor(x / CELL);
      const row = Math.floor(y / CELL);
      const key = `${col}:${row}`;
      const color = cells.get(key)?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)];
      cells.set(key, { col, row, color, alpha: textCells.has(key) ? TEXT_ALPHA : PEAK_ALPHA, litAt: now });
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!lastPoint) findTextCells();
      const rect = section.getBoundingClientRect();
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const now = performance.now();

      // Fill in the cells between two events so a fast swipe leaves no gaps.
      const from = lastPoint ?? point;
      const steps = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / (CELL / 2)));
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        light(from.x + (point.x - from.x) * t, from.y + (point.y - from.y) * t, now);
      }
      lastPoint = point;

      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onPointerLeave = () => {
      lastPoint = null;
    };

    section.addEventListener("pointermove", onPointerMove);
    section.addEventListener("pointerleave", onPointerLeave);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      section.removeEventListener("pointermove", onPointerMove);
      section.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return <canvas aria-hidden="true" className="hero-square-trail" ref={canvasRef} />;
}
