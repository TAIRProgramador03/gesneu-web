'use client';

import * as React from 'react';

interface Copo {
  x: number;
  y: number;
  radio: number;
  /** Píxeles por segundo. */
  velocidad: number;
  /** Amplitud del vaivén lateral, en px. */
  vaiven: number;
  frecuencia: number;
  fase: number;
  opacidad: number;
}

/** Un copo cada tantos px² de pantalla: menos copos en el celular que en un monitor grande. */
const PIXELES_POR_COPO = 34_000;
const MIN_COPOS = 14;
const MAX_COPOS = 44;

/** Cantidad de copos según el tamaño de la ventana. */
function cantidadPara(ancho: number, alto: number): number {
  return Math.max(MIN_COPOS, Math.min(MAX_COPOS, Math.round((ancho * alto) / PIXELES_POR_COPO)));
}

/**
 * Nieve suave en un canvas fijo. No intercepta clics y respeta "reducir movimiento".
 *
 * Pensada para acompañar sin estorbar: pocos copos, pequeños, translúcidos y
 * lentos. La velocidad va en px/segundo (no por frame), así cae igual en un
 * monitor de 60 Hz que en uno de 144 Hz.
 */
export function EfectoNieve(): React.JSX.Element | null {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let ancho = 0;
    let alto = 0;

    // Profundidad 0 (lejos) a 1 (cerca): los lejanos son más chicos, lentos y
    // tenues. Da sensación de fondo sin sumar copos.
    const nuevoCopo = (yInicial?: number): Copo => {
      const profundidad = Math.random();
      return {
        x: Math.random() * ancho,
        y: yInicial ?? -6,
        radio: 1.2 + profundidad * 1.9,
        velocidad: 14 + profundidad * 28,
        vaiven: 6 + Math.random() * 14,
        frecuencia: 0.2 + Math.random() * 0.4,
        fase: Math.random() * Math.PI * 2,
        opacidad: 0.55 + profundidad * 0.4,
      };
    };

    let copos: Copo[] = [];
    const ajustar = () => {
      const dpr = window.devicePixelRatio || 1;
      ancho = window.innerWidth;
      alto = window.innerHeight;
      canvas.width = ancho * dpr;
      canvas.height = alto * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const objetivo = cantidadPara(ancho, alto);
      if (copos.length > objetivo) copos = copos.slice(0, objetivo);
      while (copos.length < objetivo) copos.push(nuevoCopo(Math.random() * alto));
    };
    ajustar();

    let frame = 0;
    let anterior = 0;
    let t = 0;
    const dibujar = (ahora: number) => {
      // Tope de 50 ms: al volver de otra pestaña no hay un salto brusco.
      const dt = anterior ? Math.min((ahora - anterior) / 1000, 0.05) : 0;
      anterior = ahora;
      t += dt;

      ctx.clearRect(0, 0, ancho, alto);
      // Relleno celeste translúcido con un borde azul fino: se distingue sobre
      // el fondo blanco sin el contorno grueso de antes, y sobre el panel
      // oscuro el relleno claro basta.
      ctx.lineWidth = 0.9;
      for (const c of copos) {
        c.y += c.velocidad * dt;
        if (c.y > alto + 6) Object.assign(c, nuevoCopo());
        const x = c.x + Math.sin(t * c.frecuencia * Math.PI * 2 + c.fase) * c.vaiven;

        ctx.globalAlpha = c.opacidad;
        ctx.fillStyle = '#e6f2ff';
        ctx.strokeStyle = 'rgba(60, 110, 190, 0.75)';
        ctx.beginPath();
        ctx.arc(x, c.y, c.radio, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(dibujar);
    };

    const alCambiarVisibilidad = () => {
      cancelAnimationFrame(frame);
      anterior = 0;
      if (!document.hidden) frame = requestAnimationFrame(dibujar);
    };

    frame = requestAnimationFrame(dibujar);
    window.addEventListener('resize', ajustar);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', ajustar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      // 1200: sobre el contenido pero bajo los modales de MUI (1300).
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1200 }}
    />
  );
}
