"use client";

import { useEffect, useRef, useState } from "react";
import type { FestivalIntensity } from "@/types/landing";

interface ChristmasSnowCanvasProps {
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
  phase: number;
  swayAmp: number;
  swayFreq: number;
  kind: "dot" | "bokeh" | "crystal" | "gold";
  rotation: number;
  rotSpeed: number;
}

const DENSITY: Record<FestivalIntensity, number> = {
  subtle: 24,
  balanced: 44,
  festive: 68,
};

function drawCrystal(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.9, r * 0.22);
  ctx.lineCap = "round";

  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    // Small crystalline tips
    const tip = r * 0.56;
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
 * GPU-lightweight, theme-aware winter snowfall & crystalline frost overlay.
 *
 * Engineered to stay Stripe/Linear-subtle:
 *  - Automatically pauses when the browser tab is hidden (`visibilitychange`) or reduced-motion/pause is active.
 *  - Adapts palette between light mode (glacial periwinkle-ice crystals) and dark mode (luminous snow + warm gold motes).
 *  - Responds to gentle pointer movement with a subtle aerodynamic breeze without ever capturing pointer events.
 */
export function ChristmasSnowCanvas({ intensity, paused }: ChristmasSnowCanvasProps) {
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
    let breeze = 0;
    let targetBreeze = 0;
    let lastPointerX: number | null = null;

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
    const count = width < 640 ? Math.max(14, Math.round(baseCount * 0.62)) : baseCount;

    const createFlake = (randomY: boolean): Flake => {
      const roll = Math.random();
      const kind: Flake["kind"] =
        roll < 0.13 ? "crystal" : roll < 0.23 ? "gold" : roll < 0.42 ? "bokeh" : "dot";

      const radius =
        kind === "crystal"
          ? 4.2 + Math.random() * 2.8
          : kind === "bokeh"
            ? 2.8 + Math.random() * 2.6
            : kind === "gold"
              ? 1.3 + Math.random() * 1.4
              : 1.2 + Math.random() * 1.9;

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12 - Math.random() * 32,
        vx: (Math.random() - 0.5) * 0.16,
        vy: kind === "bokeh" ? 0.32 + Math.random() * 0.42 : 0.46 + Math.random() * 0.72,
        radius,
        alpha:
          kind === "bokeh"
            ? 0.16 + Math.random() * 0.2
            : kind === "crystal"
              ? 0.34 + Math.random() * 0.3
              : 0.28 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 0.22 + Math.random() * 0.45,
        swayFreq: 0.0007 + Math.random() * 0.0009,
        kind,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.008,
      };
    };

    const flakes: Flake[] = Array.from({ length: count }, () => createFlake(true));

    const onPointerMove = (e: PointerEvent) => {
      if (lastPointerX !== null) {
        const dx = e.clientX - lastPointerX;
        targetBreeze = Math.max(-0.85, Math.min(0.85, dx * 0.018));
      }
      lastPointerX = e.clientX;
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        lastTime = performance.now();
        if (!rafId) rafId = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(34, Math.max(8, now - lastTime)) / 16.667;
      lastTime = now;

      breeze += (targetBreeze - breeze) * 0.04;
      targetBreeze *= 0.94;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(now * f.swayFreq + f.phase) * f.swayAmp + breeze * (f.radius * 0.22)) * dt;
        f.rotation += f.rotSpeed * dt;

        if (f.y > height + 16) {
          flakes[i] = createFlake(false);
          continue;
        }
        if (f.x > width + 16) f.x = -14;
        if (f.x < -16) f.x = width + 14;

        if (f.kind === "crystal") {
          const color = isDark
            ? `rgba(224, 242, 254, ${f.alpha})`
            : `rgba(79, 70, 229, ${f.alpha * 0.52})`;
          drawCrystal(ctx, f.x, f.y, f.radius, f.rotation, color);
          continue;
        }

        if (f.kind === "gold") {
          const twinkle = 0.65 + 0.35 * Math.sin(now * 0.003 + f.phase);
          const color = isDark
            ? `rgba(253, 224, 71, ${f.alpha * twinkle})`
            : `rgba(217, 119, 6, ${f.alpha * 0.62 * twinkle})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
          continue;
        }

        if (f.kind === "bokeh") {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 2.1);
          if (isDark) {
            grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha})`);
            grad.addColorStop(1, "rgba(186, 230, 253, 0)");
          } else {
            grad.addColorStop(0, `rgba(99, 102, 241, ${f.alpha * 0.45})`);
            grad.addColorStop(1, "rgba(14, 165, 233, 0)");
          }
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * 2.1, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          continue;
        }

        // Crisp snow mote
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        if (isDark) {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.9, f.alpha + 0.28)})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(99, 102, 241, ${f.alpha * 0.42})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    if (!document.hidden) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [intensity, paused, isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="christmas-snow-canvas"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full transition-opacity duration-700"
      style={{ opacity: paused ? 0 : 1 }}
    />
  );
}
