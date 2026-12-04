'use client';

import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Eraser, PenTool, Type} from 'lucide-react';

type SignatureFieldProps = {
  id?: string;
  name?: string;
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
};

const MAX_IMAGE_WIDTH = 900;
const MAX_IMAGE_HEIGHT = 300;

function shrinkCanvasPng(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise(resolve => {
    const scale = Math.min(1, MAX_IMAGE_WIDTH / canvas.width, MAX_IMAGE_HEIGHT / canvas.height);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(canvas.width * scale));
    out.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = out.getContext('2d');
    if (!ctx) {
      resolve(canvas.toDataURL('image/png'));
      return;
    }
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    resolve(out.toDataURL('image/png'));
  });
}

function drawGuideLine(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.clearRect(0, 0, width, height);
  const lineY = Math.round(height * 0.76) + 0.5;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(16, lineY);
  ctx.lineTo(width - 16, lineY);
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('×', 16, lineY - 8);
}

export default function SignatureField({id, name = 'signature', value, required = false, onChange}: SignatureFieldProps) {
  const initialMode = value.startsWith('typed:') ? 'type' : 'draw';
  const [mode, setMode] = useState<'draw' | 'type'>(initialMode);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{x: number; y: number} | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const paintCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(260, container.clientWidth);
    const height = 160;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGuideLine(ctx, width, height);
    const current = valueRef.current;
    if (current.startsWith('data:image/png;base64,')) {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(width / img.width, height / img.height, 1);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      };
      img.src = current;
    }
  }, []);

  useEffect(() => {
    if (mode !== 'draw') return;
    paintCanvas();
    window.addEventListener('resize', paintCanvas);
    return () => window.removeEventListener('resize', paintCanvas);
  }, [mode, paintCanvas]);

  const pointFrom = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {x: event.clientX - rect.left, y: event.clientY - rect.top};
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Ignore pointer capture errors when pointer leaves quickly.
    }
    drawingRef.current = true;
    const pt = pointFrom(event);
    lastPointRef.current = pt;
    const ctx = event.currentTarget.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPointRef.current) return;
    event.preventDefault();
    const ctx = event.currentTarget.getContext('2d');
    if (!ctx) return;
    const pt = pointFrom(event);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    void shrinkCanvasPng(event.currentTarget).then(onChange);
  };

  const handleClear = () => {
    onChange('');
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (canvas && container) {
      const ctx = canvas.getContext('2d');
      if (ctx) drawGuideLine(ctx, Math.max(260, container.clientWidth), 160);
    }
  };

  const typedText = value.startsWith('typed:')
    ? value.slice(6)
    : (!value.startsWith('data:image/') ? value : '');

  return (
    <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode('draw');
              if (value.startsWith('typed:')) onChange('');
            }}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'draw' ? 'bg-[#087caa] text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Draw signature
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('type');
              if (value.startsWith('data:image/')) onChange('');
            }}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'type' ? 'bg-[#087caa] text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Type full name
          </button>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-900 px-2 py-1 rounded hover:bg-gray-200/70 transition-colors"
        >
          <Eraser className="w-3.5 h-3.5" />
          Clear
        </button>
      </div>

      {mode === 'draw' ? (
        <div ref={containerRef} className="relative w-full overflow-hidden rounded-md border border-gray-300 bg-white">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label="Draw your signature using mouse or touch"
            className="block w-full h-[160px] touch-none cursor-crosshair"
          />
          <input
            id={id}
            name={name}
            type="text"
            tabIndex={-1}
            readOnly
            required={required}
            value={value.startsWith('data:image/png;base64,') ? value : ''}
            onChange={() => {}}
            aria-label="Drawn signature value"
            style={{position: 'absolute', bottom: 4, left: 4, width: 1, height: 1, opacity: 0, pointerEvents: 'none'}}
          />
        </div>
      ) : (
        <div>
          <input
            id={id}
            name={name}
            type="text"
            required={required}
            minLength={2}
            maxLength={160}
            value={typedText}
            onChange={e => {
              const text = e.target.value;
              onChange(text.trim() ? `typed:${text}` : '');
            }}
            placeholder="Type your full legal name"
            className="w-full bg-white border border-gray-300 rounded-lg px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#087caa]"
          />
        </div>
      )}

      <p className="text-xs text-gray-500">
        {mode === 'draw'
          ? 'Sign inside the box above using your mouse, trackpad, or finger.'
          : 'Enter your full legal name as your electronic signature.'}
      </p>
    </div>
  );
}
SignatureField.isFormQuestion = true;
