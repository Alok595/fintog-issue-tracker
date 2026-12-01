"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ArrowUpRight,
  Circle,
  Pencil,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";

type Tool = "pencil" | "arrow" | "circle" | "rect";

interface Shape {
  tool: Tool;
  color: string;
  lineWidth: number;
  points: { x: number; y: number }[];
}

export interface AnnotationCanvasHandle {
  exportDataUrl: () => string | null;
}

interface AnnotationCanvasProps {
  backgroundSrc: string;
}

const PENCIL_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>'
)}") 2 22, crosshair`;

const COLORS = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#ffffff"];

function drawArrow(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  headLength = 16
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angle = Math.atan2(dy, dx);

  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLength * Math.cos(angle - Math.PI / 6),
    to.y - headLength * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    to.x - headLength * Math.cos(angle + Math.PI / 6),
    to.y - headLength * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill();
}

function renderShape(ctx: CanvasRenderingContext2D, shape: Shape) {
  if (shape.points.length < 2) return;
  ctx.strokeStyle = shape.color;
  ctx.lineWidth = shape.lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const start = shape.points[0];
  const end = shape.points[shape.points.length - 1];

  if (shape.tool === "pencil") {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    for (let i = 1; i < shape.points.length; i++) {
      ctx.lineTo(shape.points[i].x, shape.points[i].y);
    }
    ctx.stroke();
  } else if (shape.tool === "arrow") {
    drawArrow(ctx, start, end);
  } else if (shape.tool === "rect") {
    ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
  } else if (shape.tool === "circle") {
    const rx = Math.abs(end.x - start.x) / 2;
    const ry = Math.abs(end.y - start.y) / 2;
    const cx = (start.x + end.x) / 2;
    const cy = (start.y + end.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export const AnnotationCanvas = forwardRef<
  AnnotationCanvasHandle,
  AnnotationCanvasProps
>(function AnnotationCanvas({ backgroundSrc }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  const [tool, setTool] = useState<Tool>("pencil");
  const [color, setColor] = useState<string>(COLORS[0]);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [activeShape, setActiveShape] = useState<Shape | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      bgImgRef.current = img;
      setImgLoaded(true);
    };
    img.src = backgroundSrc;
  }, [backgroundSrc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = bgImgRef.current;
    if (!canvas || !img || !imgLoaded) return;

    canvas.width = img.naturalWidth || 1280;
    canvas.height = img.naturalHeight || 720;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const s of shapes) {
      renderShape(ctx, s);
    }
    if (activeShape) {
      renderShape(ctx, activeShape);
    }
  }, [imgLoaded, shapes, activeShape]);

  useImperativeHandle(ref, () => ({
    exportDataUrl: () => {
      return canvasRef.current?.toDataURL("image/png") ?? null;
    },
  }));

  function getCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCoords(e);
    setActiveShape({
      tool,
      color,
      lineWidth: 4,
      points: [pt, pt],
    });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!activeShape) return;
    const pt = getCoords(e);
    setActiveShape((prev) => {
      if (!prev) return null;
      if (prev.tool === "pencil") {
        return { ...prev, points: [...prev.points, pt] };
      }
      return { ...prev, points: [prev.points[0], pt] };
    });
  }

  function handlePointerUp() {
    if (!activeShape) return;
    setShapes((prev) => [...prev, activeShape]);
    setActiveShape(null);
  }

  const tools: { id: Tool; label: string; icon: React.ReactNode }[] = [
    { id: "pencil", label: "Pencil", icon: <Pencil className="h-4 w-4" /> },
    { id: "arrow", label: "Arrow", icon: <ArrowUpRight className="h-4 w-4" /> },
    { id: "circle", label: "Circle", icon: <Circle className="h-4 w-4" /> },
    { id: "rect", label: "Rectangle", icon: <Square className="h-4 w-4" /> },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                tool === t.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title={t.label}
            >
              {t.icon}
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 border-r border-slate-200 pr-2.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-5 w-5 rounded-full border-2 transition ${
                  color === c
                    ? "scale-110 border-slate-900"
                    : "border-slate-300"
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShapes((prev) => prev.slice(0, -1))}
            disabled={shapes.length === 0}
            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-200/70 disabled:opacity-40"
            title="Undo"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShapes([])}
            disabled={shapes.length === 0}
            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-40"
            title="Clear all"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative max-h-[55vh] overflow-auto rounded-xl border border-slate-200 bg-slate-100">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{ cursor: tool === "pencil" ? PENCIL_CURSOR : "crosshair" }}
          className="h-auto w-full touch-none"
        />
      </div>
    </div>
  );
});
