"use client";

import { useEffect, useRef, useState } from "react";
import type { FestivalIntensity } from "@/types/landing";

interface NewYearCanvasProps {
  intensity: FestivalIntensity;
  paused: boolean;
}

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  depth: number; // 0.35 (far) .. 1.0 (near) for multi-layer parallax
  phase: number;
  swayAmp: number;
  swayFreq: number;
  kind: "snow_dust" | "snow_crystal" | "snow_bokeh" | "gold_mote";
  rotation: number;
  rotSpeed: number;
  twinkleSpeed: number;
}

interface SkyBloom {
  x: number;
  y: number;
  age: number;
  duration: number;
  maxRadius: number;
  hue: "gold" | "indigo" | "emerald";
  embers: { angle: number; speed: number; size: number }[];
}

const DENSITY: Record<FestivalIntensity, number> = {
  subtle: 28,
  balanced: 48,
  festive: 72,
};

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.85, r * 0.2);
  ctx.lineCap = "round";

  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    const tip = r * 0.54;
    const arm = r * 0.26;
    ctx.beginPath();
    ctx.moveTo(tip, 0);
    ctx.lineTo(tip + arm * 0.7, arm * 0.7);
    ctx.moveTo(tip, 0);
    ctx.lineTo(tip + arm * 0.7, -arm * 0.7);
    ctx.moveTo(-tip, 0);
    ctx.lineTo(-tip - arm * 0.7, arm * 0.7);
    ctx.moveTo(-tip, 0);
    ctx.lineTo(-tip - arm * 0.7, -arm * 0.7);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Apple / Stripe-inspired New Year canvas:
 *  - Improved 3-layer parallax snowfall (far snow dust, rotating faceted crystals, and soft depth-of-field bokeh)
 *    with organic harmonic wind gusts and gentle pointer-reactive breeze.
 *  - Subtle drifting champagne-gold winter motes.
 *  - Soft radial light-bloom fireworks in the upper sky margins with fading ember arcs (never hard lines or clutter).
 */
export function NewYearCanvas({ intensity, paused }: NewYearCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = () => setIsDark(root.classList.contains("dark"));
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (paused) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let breeze = 0;
    let targetBreeze = 0;
    let lastPointerX: number | null = null;
    let bloomCooldown = intensity === "subtle" ? 4.2 : intensity === "festive" ? 1.8 : 2.8;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const baseCount = DENSITY[intensity] ?? DENSITY.balanced;
    const count = width < 640 ? Math.max(16, Math.round(baseCount * 0.6)) : baseCount;

    const createFlake = (randomY: boolean): Flake => {
      const roll = Math.random();
      const depth = 0.35 + Math.random() * 0.65;
      const kind: Flake["kind"] =
        roll < 0.48
          ? "snow_dust"
          : roll < 0.68
            ? "snow_crystal"
            : roll < 0.85
              ? "snow_bokeh"
              : "gold_mote";

      const radius =
        kind === "snow_bokeh"
          ? 2.8 + depth * 3.0
          : kind === "snow_crystal"
            ? 2.6 + depth * 2.6
            : kind === "gold_mote"
              ? 1.4 + depth * 1.8
              : 1.0 + depth * 1.5;

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -20 - Math.random() * 70,
        vx: (Math.random() - 0.5) * 9 * depth,
        vy: (17 + Math.random() * 23) * depth,
        radius,
        alpha:
          kind === "snow_bokeh"
            ? 0.22 + depth * 0.2
            : kind === "gold_mote"
              ? 0.4 + depth * 0.35
              : 0.36 + depth * 0.42,
        depth,
        phase: Math.random() * Math.PI * 2,
        swayAmp: (6 + Math.random() * 13) * depth,
        swayFreq: 0.4 + Math.random() * 0.7,
        kind,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.7,
        twinkleSpeed: 1.5 + Math.random() * 2.0,
      };
    };

    const flakes: Flake[] = Array.from({ length: count }, () => createFlake(true));
    const blooms: SkyBloom[] = [];

    const spawnBloom = () => {
      const leftSide = Math.random() < 0.5;
      const x = leftSide ? width * (0.06 + Math.random() * 0.2) : width * (0.74 + Math.random() * 0.2);
      const y = height * (0.1 + Math.random() * 0.22);
      const hues: SkyBloom["hue"][] = ["gold", "indigo", "emerald"];
      const emberCount = 12;
      const embers = Array.from({ length: emberCount }, (_, i) => ({
        angle: (i / emberCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22,
        speed: 0.72 + Math.random() * 0.35,
        size: 1.2 + Math.random() * 1.1,
      }));
      blooms.push({
        x,
        y,
        age: 0,
        duration: 1.9 + Math.random() * 0.6,
        maxRadius: 34 + Math.random() * 22,
        hue: hues[Math.floor(Math.random() * hues.length)],
        embers,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      if (lastPointerX !== null) {
        const dx = Math.max(-40, Math.min(40, e.clientX - lastPointerX));
        targetBreeze = Math.max(-26, Math.min(26, dx * 0.6));
      }
      lastPointerX = e.clientX;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (document.hidden) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const ambientGust = Math.sin(elapsed * 0.42) * 5.5 + Math.sin(elapsed * 1.05) * 2.2;
      breeze += (targetBreeze + ambientGust - breeze) * Math.min(1, dt * 3.0);
      targetBreeze *= Math.pow(0.18, dt);

      ctx.clearRect(0, 0, width, height);

      // Soft ambient New Year light blooms in upper margins
      bloomCooldown -= dt;
      if (bloomCooldown <= 0 && blooms.length < (intensity === "festive" ? 3 : 2)) {
        spawnBloom();
        bloomCooldown = intensity === "subtle" ? 4.4 : intensity === "festive" ? 1.9 : 2.9;
      }

      for (let i = blooms.length - 1; i >= 0; i--) {
        const b = blooms[i];
        b.age += dt;
        if (b.age >= b.duration) {
          blooms.splice(i, 1);
          continue;
        }
        const t = b.age / b.duration;
        const easeOut = 1 - Math.pow(1 - t, 3);
        const fade = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;

        const rgb =
          b.hue === "gold"
            ? isDark
              ? "251, 191, 36"
              : "217, 119, 6"
            : b.hue === "indigo"
              ? isDark
                ? "129, 140, 248"
                : "79, 70, 229"
              : isDark
                ? "52, 211, 153"
                : "5, 150, 105";

        // Soft outer atmospheric halo
        const haloR = b.maxRadius * (0.4 + 0.7 * easeOut);
        const halo = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, haloR);
        halo.addColorStop(0, `rgba(${rgb}, ${(fade * (isDark ? 0.22 : 0.14)).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Fading glowing embers drifting gently downward with gravity
        const gravityY = t * t * 14;
        for (const ember of b.embers) {
          const r = b.maxRadius * ember.speed * easeOut;
          const ex = b.x + Math.cos(ember.angle) * r;
          const ey = b.y + Math.sin(ember.angle) * r + gravityY;
          ctx.fillStyle = `rgba(${rgb}, ${(fade * (isDark ? 0.72 : 0.45)).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(ex, ey, ember.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3-layer parallax snowfall + champagne-gold motes
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += f.swayFreq * dt;
        f.rotation += f.rotSpeed * dt;

        const sway = Math.sin(f.phase) * f.swayAmp;
        f.x += (f.vx + breeze * f.depth) * dt + sway * dt * 0.55;
        f.y += f.vy * dt;

        if (f.y > height + 24) {
          flakes[i] = createFlake(false);
          continue;
        }
        if (f.x < -28) f.x = width + 24;
        if (f.x > width + 28) f.x = -24;

        const twinkle = 0.75 + 0.25 * Math.sin(elapsed * f.twinkleSpeed + f.phase);
        const a = f.alpha * twinkle;

        if (f.kind === "gold_mote") {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 2.2);
          if (isDark) {
            grad.addColorStop(0, `rgba(253, 224, 71, ${(a * 0.9).toFixed(3)})`);
            grad.addColorStop(1, "rgba(253, 224, 71, 0)");
          } else {
            grad.addColorStop(0, `rgba(217, 119, 6, ${(a * 0.58).toFixed(3)})`);
            grad.addColorStop(1, "rgba(217, 119, 6, 0)");
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (f.kind === "snow_crystal") {
          const color = isDark
            ? `rgba(226, 232, 240, ${(a * 0.72).toFixed(3)})`
            : `rgba(129, 140, 248, ${(a * 0.52).toFixed(3)})`;
          drawCrystal(ctx, f.x, f.y, f.radius, f.rotation, color);
        } else if (f.kind === "snow_bokeh") {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 2.1);
          if (isDark) {
            grad.addColorStop(0, `rgba(255, 255, 255, ${(a * 0.85).toFixed(3)})`);
            grad.addColorStop(0.5, `rgba(199, 210, 254, ${(a * 0.35).toFixed(3)})`);
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
          } else {
            grad.addColorStop(0, `rgba(99, 102, 241, ${(a * 0.48).toFixed(3)})`);
            grad.addColorStop(0.5, `rgba(147, 197, 253, ${(a * 0.25).toFixed(3)})`);
            grad.addColorStop(1, "rgba(99, 102, 241, 0)");
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = isDark
            ? `rgba(248, 250, 252, ${(a * 0.85).toFixed(3)})`
            : `rgba(99, 102, 241, ${(a * 0.52).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [intensity, paused, isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="new-year-canvas"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}
