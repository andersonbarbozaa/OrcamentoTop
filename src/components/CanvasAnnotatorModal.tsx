import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Circle, Type, Undo2, Check } from 'lucide-react';
import { Modal } from './Modal';

type Tool = 'arrow' | 'circle' | 'text';

interface CanvasAnnotatorModalProps {
  open: boolean;
  imageUrl: string;
  onClose: () => void;
  onSave: (annotatedDataUrl: string) => void;
}

export const CanvasAnnotatorModal: React.FC<CanvasAnnotatorModalProps> = ({
  open,
  imageUrl,
  onClose,
  onSave,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<Tool>('arrow');
  const [color, setColor] = useState('#ef4444');
  const [textInput, setTextInput] = useState('');
  const [history, setHistory] = useState<ImageData[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [snapshot, setSnapshot] = useState<ImageData | null>(null);

  useEffect(() => {
    if (!open || !imageUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxW = 760;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setHistory([ctx.getImageData(0, 0, canvas.width, canvas.height)]);
    };
    img.src = imageUrl;
  }, [open, imageUrl]);

  const getCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const drawArrow = (
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    const headLen = 14;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getCoords(e);

    if (tool === 'text') {
      const txt = textInput.trim() || prompt('Digite o texto da anotação:') || '';
      if (!txt) return;
      ctx.font = 'bold 18px Inter, sans-serif';
      const metrics = ctx.measureText(txt);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(pos.x - 4, pos.y - 18, metrics.width + 8, 24);
      ctx.fillStyle = color;
      ctx.fillText(txt, pos.x, pos.y);
      setHistory((prev) => [...prev, ctx.getImageData(0, 0, canvas.width, canvas.height)]);
      return;
    }

    setDrawing(true);
    setStartPos(pos);
    setSnapshot(ctx.getImageData(0, 0, canvas.width, canvas.height));
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing || !startPos || !snapshot) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.putImageData(snapshot, 0, 0);
    const pos = getCoords(e);

    if (tool === 'arrow') {
      drawArrow(ctx, startPos.x, startPos.y, pos.x, pos.y);
    } else if (tool === 'circle') {
      const r = Math.hypot(pos.x - startPos.x, pos.y - startPos.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(startPos.x, startPos.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  const handleMouseUp = () => {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    setHistory((prev) => [...prev, ctx.getImageData(0, 0, canvas.width, canvas.height)]);
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const next = history.slice(0, -1);
    ctx.putImageData(next[next.length - 1], 0, 0);
    setHistory(next);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSave(canvas.toDataURL('image/png'));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Anotar Prévia / Mockup"
      subtitle="Desenhe setas, círculos ou adicione textos rápidos sobre a imagem"
      maxWidth="max-w-4xl"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool('arrow')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                tool === 'arrow'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" /> Seta
            </button>
            <button
              type="button"
              onClick={() => setTool('circle')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                tool === 'circle'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Circle className="w-3.5 h-3.5" /> Círculo
            </button>
            <button
              type="button"
              onClick={() => setTool('text')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                tool === 'text'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Type className="w-3.5 h-3.5" /> Texto
            </button>

            {tool === 'text' && (
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Texto e clique na imagem..."
                className="ml-2 px-2.5 py-1 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
              />
            )}
          </div>

          <div className="flex items-center gap-2">
            {['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#ffffff'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`w-5 h-5 rounded-full border-2 ${
                  color === c ? 'border-indigo-500 scale-110' : 'border-slate-500/40'
                }`}
              />
            ))}
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length <= 1}
              className="ml-2 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" /> Desfazer
            </button>
          </div>
        </div>

        <div className="flex justify-center bg-slate-950 rounded-xl p-2 overflow-auto max-h-[60vh]">
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            className="cursor-crosshair rounded-lg max-w-full"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Check className="w-4 h-4" /> Aplicar Anotações
          </button>
        </div>
      </div>
    </Modal>
  );
};
