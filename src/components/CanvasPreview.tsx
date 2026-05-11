import { useEffect, useRef } from 'react';

interface Props {
  canvas: HTMLCanvasElement | null;
  label?: string;
  scale?: number;
}

/**
 * Muestra un `HTMLCanvasElement` escalado (nearest-neighbor si scale > 1) en un canvas de React.
 */
export default function CanvasPreview({ canvas, label, scale = 8 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas || !ref.current) return;
    const dst = ref.current;
    dst.width = canvas.width * scale;
    dst.height = canvas.height * scale;
    const ctx = dst.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0, dst.width, dst.height);
  }, [canvas, scale]);

  return (
    <div className="flex flex-col items-center gap-2">
      {label && (
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>
      )}
      <canvas
        ref={ref}
        className="rounded-lg border border-gray-200 shadow-sm max-w-full"
        style={{ imageRendering: scale > 1 ? 'pixelated' : 'auto' }}
      />
    </div>
  );
}
