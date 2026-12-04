import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  renderCalligraphicStrokes,
  type SignatureStroke,
} from '../utils/signatureEnhancer';
import { generateMonogramSignature } from '../utils/monogramSignature';

interface SignaturePadProps {
  fullName: string;
  initialLetter: string;
  variantIndex: number;
  onInitialChange: (letter: string) => void;
  onVariantChange: (nextVariant: number) => void;
  onStrokesChange: (strokes: SignatureStroke[]) => void;
}

export default function SignaturePad({
  fullName,
  initialLetter,
  variantIndex,
  onInitialChange,
  onVariantChange,
  onStrokesChange,
}: SignaturePadProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [nonEnglishWarning, setNonEnglishWarning] = useState(false);

  const strokes = useMemo(
    () => generateMonogramSignature(initialLetter, fullName, variantIndex),
    [initialLetter, fullName, variantIndex]
  );

  useEffect(() => {
    onStrokesChange(strokes);
  }, [strokes, onStrokesChange]);

  const drawPreview = useCallback((strokesToDraw: SignatureStroke[]) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetWidth = Math.round(rect.width * dpr);
    const targetHeight = Math.round(rect.height * dpr);

    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    if (strokesToDraw.length > 0) {
      renderCalligraphicStrokes(
        ctx,
        strokesToDraw,
        (nx) => nx * rect.width,
        (ny) => ny * rect.height,
        4.6,
        '#FA0505'
      );
    }
  }, []);

  useEffect(() => {
    drawPreview(strokes);
  }, [strokes, drawPreview]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      drawPreview(strokes);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [strokes, drawPreview]);

  const handleLetterInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw) {
      setNonEnglishWarning(false);
      onInitialChange('');
      return;
    }

    // Extract the most recently typed English letter (supports replacing existing letter seamlessly)
    const englishLetters = raw.toUpperCase().replace(/[^A-Z]/g, '');
    if (!englishLetters) {
      setNonEnglishWarning(true);
      return;
    }

    setNonEnglishWarning(false);
    const nextLetter = englishLetters.slice(-1);
    onInitialChange(nextLetter);
  };

  const hasLetter = initialLetter.length === 1;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="signature-initial-input"
          className="text-sm font-semibold text-slate-800"
        >
          التوقيع (أول حرف بالإنجليزية)
        </label>

        {hasLetter && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onVariantChange(variantIndex + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>شكل آخر</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNonEnglishWarning(false);
                onInitialChange('');
              }}
              aria-label="مسح حرف التوقيع"
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>مسح</span>
            </button>
          </div>
        )}
      </div>

      {/* Single English Letter Input + Live Signature Preview */}
      <div className="flex items-stretch gap-3">
        <div className="shrink-0 flex flex-col justify-center">
          <input
            id="signature-initial-input"
            type="text"
            value={initialLetter}
            onChange={handleLetterInput}
            placeholder="M"
            dir="ltr"
            lang="en"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            aria-label="أول حرف من الاسم باللغة الإنجليزية"
            className={`w-16 sm:w-[70px] h-full min-h-[76px] rounded-xl border bg-white text-center text-2xl font-bold uppercase tracking-wider text-slate-900 placeholder:text-slate-300 transition-colors focus:outline-none focus:ring-2 ${
              nonEnglishWarning
                ? 'border-red-500 focus:border-red-600 focus:ring-red-600/15'
                : 'border-slate-300 focus:border-red-600 focus:ring-red-600/15'
            }`}
          />
        </div>

        <div
          ref={containerRef}
          className="relative flex-1 aspect-[2.35/1] min-h-[76px] rounded-xl border border-slate-200 bg-slate-50/80 overflow-hidden select-none"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 bottom-4 border-b border-slate-200/80"
          />

          {!hasLetter && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center px-3 text-center"
            >
              <span className="text-xs text-slate-400 leading-relaxed">
                اكتب حرفًا إنجليزيًا (A–Z) ليُصمَّم لك توقيع فريد
              </span>
            </div>
          )}

          <canvas
            ref={canvasRef}
            aria-label="معاينة التوقيع التلقائي"
            className="w-full h-full block"
          />
        </div>
      </div>

      {nonEnglishWarning ? (
        <p role="alert" className="text-xs font-semibold text-red-600">
          يرجى كتابة حرف واحد باللغة الإنجليزية فقط (من A إلى Z).
        </p>
      ) : (
        <p className="text-xs text-slate-500">
          {hasLetter
            ? 'توقيع مخصّص وفريد مبني على اسمك وحرفك، ويمكنك تغيير نمطه من «شكل آخر».'
            : 'اترك الخانة فارغة للإبقاء على التوقيع الافتراضي، أو اكتب حرفك الإنجليزي الأول.'}
        </p>
      )}
    </div>
  );
}
