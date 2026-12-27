"use client";

import { useEffect, useRef } from "react";

// The end of the intro: the blue rule under TRUST. opens out to fill the screen, the Deep D lands on it,
// its blue floor falls away, and the camera flies through the opening into the real page underneath.
//
// Everything is drawn on one canvas in logo units (the mark is 200 x 220). The opening is cut out of the
// canvas, so what shows through it is the live page rather than a picture of it.

const OPEN_S = 0.34; // the rule opens out to the edges
const LAND_S = 0.46; // the mark has settled
const FLY_S = 0.62; // camera starts moving; the mark is readable until here
const FLIGHT_S = 0.84;
const FLOOR_S = 0.26; // how long the floor takes to fall away
export const DIVE_MS = Math.round((FLY_S + FLIGHT_S) * 1000);

const BLUE = "#2563eb";
const INK = [15, 23, 42];
const LIT = [22, 37, 82]; // walls that catch a little light once we are moving
const CENTER = { x: 102, y: 110 }; // middle of the opening
const DEPTH = 0.56; // how far the wall runs back, against a starting camera distance of 1
const NEAR = 0.012;

type Point = readonly [number, number];
const arc = (cx: number, cy: number, r: number, from: number, to: number): Point[] =>
  Array.from({ length: 25 }, (_, i) => {
    const angle = from + ((to - from) * i) / 24;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)] as const;
  });
const QUARTER = Math.PI / 2;
const OUTLINE: Point[] = [[0, 0], ...arc(108, 92, 92, -QUARTER, 0), ...arc(108, 128, 92, 0, QUARTER), [0, 220]];
const OPENING: Point[] = [[52, 48], ...arc(104, 96, 48, -QUARTER, 0), ...arc(104, 124, 48, 0, QUARTER), [52, 172]];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const easeOut = (x: number, power: number) => 1 - (1 - clamp(x)) ** power;

// How much each wall facet faces the light, from 0 (top left) to 1 (bottom right).
const FACING = OPENING.map((a, i) => {
  const b = OPENING[(i + 1) % OPENING.length];
  const [nx, ny] = [b[1] - a[1], a[0] - b[0]];
  return 0.5 + (0.5 * (nx * 0.6 + ny * 0.8)) / (Math.hypot(nx, ny) || 1);
});

type Props = {
  /** Where the blue rule under TRUST. is on screen. */
  getRule: () => DOMRect | undefined;
  /** The blue covers the whole screen, so what is behind it can go. */
  onCovered: () => void;
  /** The camera is through and the page is fully in view. */
  onDone: () => void;
};

export function IntoTheD({ getRule, onCovered, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      onDone();
      return;
    }
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.scale(ratio, ratio);

    const rule = getRule();
    const from = rule ?? { left: width / 2, right: width / 2, top: height / 2, bottom: height / 2 };
    // Pixels per logo unit at rest, and at the moment the opening has cleared the corners of this screen.
    const rest = Math.min(width * 0.0026, height * 0.0019);
    const cleared = Math.max(width / 2 / 48, height / 2 / 62) * 1.6;
    const travel = 1 + DEPTH - (rest * 1.03) / cleared;

    const trace = (points: Point[]) => {
      context.beginPath();
      points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.closePath();
    };

    let frame = 0;
    let started = 0;
    let covered = false;

    const draw = (now: number) => {
      started ||= now;
      const t = (now - started) / 1000;
      if (t >= FLY_S + FLIGHT_S) {
        context.clearRect(0, 0, width, height);
        onDone();
        return;
      }
      frame = requestAnimationFrame(draw);
      context.clearRect(0, 0, width, height);

      if (!covered && t >= OPEN_S) {
        covered = true;
        onCovered();
      }

      context.save();
      if (t < OPEN_S) {
        // Sideways first, then up and down, so it still reads as the rule stretching.
        const across = easeOut(t / (OPEN_S * 0.55), 3);
        const apart = smooth((t - OPEN_S * 0.22) / (OPEN_S * 0.78));
        const left = from.left * (1 - across);
        const top = from.top * (1 - apart);
        context.beginPath();
        context.rect(left, top, from.right + (width - from.right) * across - left, from.bottom + (height - from.bottom) * apart - top);
        context.clip();
      }
      context.fillStyle = BLUE;
      context.fillRect(0, 0, width, height);

      const land = easeOut((t - OPEN_S * 0.3) / (LAND_S - OPEN_S * 0.3), 3.2);
      const scale = rest * (1 + 0.03 * clamp((t - LAND_S) / (FLY_S - LAND_S)));
      const camera = 1 - travel * clamp((t - FLY_S) / FLIGHT_S) ** 1.26;
      const depth = DEPTH * smooth((t - FLY_S) / 0.24);
      const front = scale / Math.max(NEAR, camera);
      const back = scale / Math.max(NEAR, camera + depth);
      const oblique = 30 * (1 - smooth((t - FLY_S) / 0.36)); // the logo's own angle eases to head-on
      const cx = width / 2;
      const cy = height / 2 + (1 - land) * height * 0.62;
      const project = (points: Point[], size: number, shift = 0): Point[] =>
        points.map(([x, y]) => [cx + (x - CENTER.x + shift) * size, cy + (y - CENTER.y + shift) * size] as const);

      const rim = project(OPENING, front);
      const far = project(OPENING, back, oblique);

      trace(project(OUTLINE, front));
      context.fillStyle = "#fff";
      context.fill();
      trace(rim);
      context.fillStyle = `rgb(${INK})`;
      context.fill();
      context.clip();

      const light = smooth((t - FLY_S) / 0.3);
      if (light > 0) {
        context.lineWidth = 1;
        rim.forEach((point, i) => {
          const next = (i + 1) % rim.length;
          const amount = light * FACING[i];
          const color = `rgb(${INK.map((value, c) => Math.round(value + (LIT[c] - value) * amount))})`;
          trace([point, rim[next], far[next], far[i]]);
          context.fillStyle = color;
          context.fill();
          context.strokeStyle = color;
          context.stroke();
        });
      }

      const fall = clamp((t - FLY_S) / FLOOR_S);
      trace(far);
      if (fall > 0) {
        context.globalCompositeOperation = "destination-out";
        context.fill();
        context.globalCompositeOperation = "source-over";
        const size = (1 - fall) ** 1.9;
        const [mx, my] = project([[CENTER.x, CENTER.y]], back, oblique)[0];
        trace(far.map(([x, y]) => [mx + (x - mx) * size, my + (y - my) * size] as const));
      }
      context.fillStyle = BLUE;
      context.fill();
      context.restore();
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [getRule, onCovered, onDone]);

  return <canvas className="ld-dive" ref={canvasRef} />;
}
