"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toPng } from "html-to-image";
import { Camera, Loader2, PictureInPicture2, Send, X } from "lucide-react";
import {
  AnnotationCanvas,
  type AnnotationCanvasHandle,
} from "@/components/AnnotationCanvas";
import type { TeamMemberDTO } from "@/lib/types";

interface DocumentPictureInPicture {
  requestWindow: (options?: {
    width?: number;
    height?: number;
  }) => Promise<Window>;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPicture;
  }
}

interface FloatingCaptureWidgetProps {
  onTaskCreated?: () => void;
}

export function FloatingCaptureWidget({
  onTaskCreated,
}: FloatingCaptureWidgetProps) {
  const { data: session } = useSession();
  const canvasRef = useRef<AnnotationCanvasHandle | null>(null);

  const [capturing, setCapturing] = useState(false);
  const [pipOpen, setPipOpen] = useState(false);
  const [areaBgSrc, setAreaBgSrc] = useState<string | null>(null);
  const [areaRect, setAreaRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const areaStartRef = useRef<{ x: number; y: number } | null>(null);
  const [screenshotSrc, setScreenshotSrc] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [developers, setDevelopers] = useState<TeamMemberDTO[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!screenshotSrc) return;
    fetch("/api/users", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { users?: TeamMemberDTO[] } | null) => {
        if (data?.users) {
          setDevelopers(data.users.filter((u) => u.role === "developer"));
        }
      })
      .catch(() => {});
  }, [screenshotSrc]);
  const [error, setError] = useState<string | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    pointerX: number;
    pointerY: number;
    startLeft: number;
    startTop: number;
    moved: boolean;
  } | null>(null);

  const handleCapture = useCallback(async (areaMode = false) => {
    setError(null);
    setCapturing(true);
    try {
      const dataUrl = await toPng(document.body, {
        cacheBust: true,
        filter: (node) => {
          if (node instanceof HTMLElement && node.dataset.bugWidget === "true") {
            return false;
          }
          return true;
        },
      });
      if (areaMode) {
        setAreaBgSrc(dataUrl);
      } else {
        setScreenshotSrc(dataUrl);
      }
    } catch (err) {
      console.error("Screen capture failed:", err);
      setError("Could not capture screen. Try again.");
    } finally {
      setCapturing(false);
    }
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && areaBgSrc) {
        setAreaBgSrc(null);
        setAreaRect(null);
        areaStartRef.current = null;
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.shiftKey) {
        const key = e.key.toLowerCase();
        if (key === "s" || key === "a") {
          e.preventDefault();
          if (session?.user && !screenshotSrc && !areaBgSrc && !capturing) {
            handleCapture(key === "a");
          }
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [session?.user, screenshotSrc, areaBgSrc, capturing, handleCapture]);

  if (!session?.user) {
    return null;
  }

  async function handleOpenPip() {
    if (!window.documentPictureInPicture) {
      setError(
        "Always-on-top Picture-in-Picture requires Chrome or Edge (116+)."
      );
      return;
    }

    try {
      const pipWin = await window.documentPictureInPicture.requestWindow({
        width: 220,
        height: 84,
      });

      const doc = pipWin.document;
      doc.body.style.cssText =
        "margin:0;background:#09090b;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;justify-content:center;align-items:center;min-height:100vh;padding:10px;box-sizing:border-box;";

      let liveStream: MediaStream | null = null;
      let liveVideo: HTMLVideoElement | null = null;

      function stopLiveStream() {
        if (liveStream) {
          liveStream.getTracks().forEach((t) => t.stop());
          liveStream = null;
        }
        liveVideo = null;
      }

      async function grabInstantFrame(): Promise<string> {
        if (!liveStream || !liveStream.active || !liveVideo) {
          liveStream = await navigator.mediaDevices.getDisplayMedia({
            video: { displaySurface: "monitor" },
          });
          liveVideo = doc.createElement("video");
          liveVideo.srcObject = liveStream;
          liveVideo.muted = true;
          await liveVideo.play();
          liveStream.getVideoTracks()[0]?.addEventListener("ended", () => {
            stopLiveStream();
          });
        }

        const captureCanvas = doc.createElement("canvas");
        captureCanvas.width = liveVideo.videoWidth || 1280;
        captureCanvas.height = liveVideo.videoHeight || 720;
        const ctx = captureCanvas.getContext("2d");
        ctx?.drawImage(
          liveVideo,
          0,
          0,
          captureCanvas.width,
          captureCanvas.height
        );
        return captureCanvas.toDataURL("image/png");
      }

      function renderIdleButton() {
        doc.body.innerHTML = "";
        try {
          pipWin.resizeTo(220, 84);
        } catch {
          // Ignore if browser restricts resize
        }

        const btn = doc.createElement("button");
        btn.type = "button";
        btn.innerText = "📷 Report Issue";
        btn.style.cssText =
          "width:100%;padding:12px 16px;border-radius:9999px;border:none;background:#4f46e5;color:#fff;font-size:14px;font-weight:600;cursor:pointer;box-shadow:0 6px 18px rgba(79,70,229,0.45);";

        btn.onclick = async () => {
          try {
            const frame = await grabInstantFrame();
            renderAnnotator(frame);
          } catch {
            // User cancelled screen picker
          }
        };

        doc.body.appendChild(btn);
      }

      function renderAnnotator(bgDataUrl: string) {
        doc.body.innerHTML = "";
        try {
          pipWin.resizeTo(760, 620);
        } catch {
          // Ignore if browser restricts resize
        }

        const wrap = doc.createElement("div");
        wrap.style.cssText =
          "width:100%;display:flex;flex-direction:column;gap:10px;";

        const topBar = doc.createElement("div");
        topBar.style.cssText =
          "display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;";

        let tool: "pencil" | "arrow" | "circle" | "rect" = "pencil";
        const shapes: {
          tool: "pencil" | "arrow" | "circle" | "rect";
          points: { x: number; y: number }[];
        }[] = [];
        let active: {
          tool: "pencil" | "arrow" | "circle" | "rect";
          points: { x: number; y: number }[];
        } | null = null;

        const toolsDiv = doc.createElement("div");
        toolsDiv.style.cssText = "display:flex;gap:6px;";
        (
          [
            ["pencil", "Pencil"],
            ["arrow", "Arrow"],
            ["circle", "Circle"],
            ["rect", "Rect"],
          ] as const
        ).forEach(([id, label]) => {
          const tb = doc.createElement("button");
          tb.type = "button";
          tb.innerText = label;
          tb.style.cssText =
            "padding:6px 10px;border-radius:8px;border:1px solid #3f3f46;background:#18181b;color:#f4f4f5;font-size:12px;cursor:pointer;";
          tb.onclick = () => {
            tool = id;
          };
          toolsDiv.appendChild(tb);
        });

        const rightDiv = doc.createElement("div");
        rightDiv.style.cssText = "display:flex;gap:6px;";

        const undoBtn = doc.createElement("button");
        undoBtn.type = "button";
        undoBtn.innerText = "Undo";
        undoBtn.style.cssText =
          "padding:6px 10px;border-radius:8px;border:1px solid #3f3f46;background:#18181b;color:#f4f4f5;font-size:12px;cursor:pointer;";

        const cancelBtn = doc.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.innerText = "Cancel";
        cancelBtn.style.cssText =
          "padding:6px 10px;border-radius:8px;border:1px solid #3f3f46;background:transparent;color:#a1a1aa;font-size:12px;cursor:pointer;";
        cancelBtn.onclick = () => renderIdleButton();

        rightDiv.appendChild(undoBtn);
        rightDiv.appendChild(cancelBtn);
        topBar.appendChild(toolsDiv);
        topBar.appendChild(rightDiv);

        const canvas = doc.createElement("canvas");
        canvas.style.cssText =
          "width:100%;max-height:55vh;object-fit:contain;border-radius:10px;border:1px solid #27272a;background:#000;cursor:crosshair;";

        const bgImg = new Image();
        bgImg.onload = () => {
          canvas.width = bgImg.naturalWidth || 1280;
          canvas.height = bgImg.naturalHeight || 720;
          redraw();
        };
        bgImg.src = bgDataUrl;

        function drawShape(
          ctx: CanvasRenderingContext2D,
          s: {
            tool: "pencil" | "arrow" | "circle" | "rect";
            points: { x: number; y: number }[];
          }
        ) {
          if (s.points.length < 2) return;
          ctx.strokeStyle = "#ef4444";
          ctx.fillStyle = "#ef4444";
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          const p0 = s.points[0];
          const p1 = s.points[s.points.length - 1];

          if (s.tool === "pencil") {
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < s.points.length; i++) {
              ctx.lineTo(s.points[i].x, s.points[i].y);
            }
            ctx.stroke();
          } else if (s.tool === "rect") {
            ctx.strokeRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
          } else if (s.tool === "circle") {
            ctx.beginPath();
            ctx.ellipse(
              (p0.x + p1.x) / 2,
              (p0.y + p1.y) / 2,
              Math.abs(p1.x - p0.x) / 2,
              Math.abs(p1.y - p0.y) / 2,
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
          } else if (s.tool === "arrow") {
            const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(
              p1.x - 16 * Math.cos(angle - Math.PI / 6),
              p1.y - 16 * Math.sin(angle - Math.PI / 6)
            );
            ctx.lineTo(
              p1.x - 16 * Math.cos(angle + Math.PI / 6),
              p1.y - 16 * Math.sin(angle + Math.PI / 6)
            );
            ctx.closePath();
            ctx.fill();
          }
        }

        function redraw() {
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
          shapes.forEach((s) => drawShape(ctx, s));
          if (active) drawShape(ctx, active);
        }

        undoBtn.onclick = () => {
          shapes.pop();
          redraw();
        };

        function getPt(e: PointerEvent) {
          const rect = canvas.getBoundingClientRect();
          return {
            x: ((e.clientX - rect.left) * canvas.width) / rect.width,
            y: ((e.clientY - rect.top) * canvas.height) / rect.height,
          };
        }

        canvas.onpointerdown = (e) => {
          const pt = getPt(e);
          active = { tool, points: [pt, pt] };
        };
        canvas.onpointermove = (e) => {
          if (!active) return;
          const pt = getPt(e);
          if (active.tool === "pencil") active.points.push(pt);
          else active.points[1] = pt;
          redraw();
        };
        canvas.onpointerup = () => {
          if (!active) return;
          shapes.push(active);
          active = null;
          redraw();
        };

        const desc = doc.createElement("textarea");
        desc.rows = 2;
        desc.placeholder = "Describe the issue...";
        desc.style.cssText =
          "width:100%;padding:8px 12px;border-radius:10px;border:1px solid #27272a;background:#18181b;color:#fff;font-size:13px;box-sizing:border-box;";

        const submitBtn = doc.createElement("button");
        submitBtn.type = "button";
        submitBtn.innerText = "Submit to Dashboard";
        submitBtn.style.cssText =
          "align-self:flex-end;padding:9px 16px;border-radius:10px;border:none;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;";

        submitBtn.onclick = async () => {
          if (!desc.value.trim()) {
            desc.style.borderColor = "#ef4444";
            return;
          }
          submitBtn.disabled = true;
          submitBtn.innerText = "Submitting...";
          try {
            const uploadRes = await fetch("/api/upload", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ dataUrl: canvas.toDataURL("image/png") }),
            });
            const uploadData = (await uploadRes.json()) as {
              url?: string;
              publicId?: string;
            };
            if (!uploadRes.ok || !uploadData.url) {
              throw new Error("Upload failed");
            }

            const taskRes = await fetch("/api/tasks", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                description: desc.value.trim(),
                screenshotUrl: uploadData.url,
                screenshotPublicId: uploadData.publicId,
                pageUrl: "External Tab (PiP)",
              }),
            });
            if (!taskRes.ok) throw new Error("Task create failed");

            window.dispatchEvent(new CustomEvent("managetwp:task-created"));
            onTaskCreated?.();
            renderIdleButton();
          } catch {
            submitBtn.disabled = false;
            submitBtn.innerText = "Submit to Dashboard";
          }
        };

        wrap.appendChild(topBar);
        wrap.appendChild(canvas);
        wrap.appendChild(desc);
        wrap.appendChild(submitBtn);
        doc.body.appendChild(wrap);
      }

      renderIdleButton();
      setPipOpen(true);
      pipWin.addEventListener("pagehide", () => {
        stopLiveStream();
        setPipOpen(false);
      });
    } catch (err) {
      console.error("Failed to open PiP window:", err);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim()) {
      setError("Please describe the issue.");
      return;
    }

    const annotatedDataUrl = canvasRef.current?.exportDataUrl() || screenshotSrc;
    if (!annotatedDataUrl) return;

    setSubmitting(true);
    setError(null);

    try {
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl: annotatedDataUrl }),
      });

      const uploadData = (await uploadRes.json()) as {
        url?: string;
        publicId?: string;
        error?: string;
      };

      if (!uploadRes.ok || !uploadData.url) {
        throw new Error(uploadData.error || "Screenshot upload failed.");
      }

      const taskRes = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: description.trim(),
          screenshotUrl: uploadData.url,
          screenshotPublicId: uploadData.publicId,
          pageUrl: window.location.pathname,
          assignedToId: assignedToId || undefined,
        }),
      });

      const taskData = (await taskRes.json()) as { error?: string };
      if (!taskRes.ok) {
        throw new Error(taskData.error || "Failed to create task.");
      }

      setScreenshotSrc(null);
      setDescription("");
      setAssignedToId("");
      window.dispatchEvent(new CustomEvent("managetwp:task-created"));
      onTaskCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div data-bug-widget="true">
      {/* Draggable Floating Camera + PiP Pop-out Buttons */}
      <div
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          dragRef.current = {
            pointerId: e.pointerId,
            pointerX: e.clientX,
            startLeft: rect.left,
            startTop: rect.top,
            pointerY: e.clientY,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.pointerX;
          const dy = e.clientY - dragRef.current.pointerY;
          if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
            if (!dragRef.current.moved) {
              dragRef.current.moved = true;
              try {
                e.currentTarget.setPointerCapture(dragRef.current.pointerId);
              } catch {
                // Ignore if pointer capture unavailable
              }
            }
          }
          if (!dragRef.current.moved) return;
          const maxLeft = window.innerWidth - e.currentTarget.offsetWidth - 8;
          const maxTop = window.innerHeight - e.currentTarget.offsetHeight - 8;
          setPos({
            x: Math.min(Math.max(8, dragRef.current.startLeft + dx), maxLeft),
            y: Math.min(Math.max(8, dragRef.current.startTop + dy), maxTop),
          });
        }}
        onPointerUp={() => {
          if (dragRef.current?.moved) {
            setTimeout(() => {
              dragRef.current = null;
            }, 0);
          } else {
            dragRef.current = null;
          }
        }}
        style={pos ? { left: pos.x, top: pos.y } : undefined}
        className={`fixed z-40 flex cursor-grab touch-none items-center gap-2 active:cursor-grabbing ${
          pos ? "" : "right-6 bottom-6"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            if (dragRef.current?.moved) return;
            handleOpenPip();
          }}
          className={`flex items-center gap-1.5 rounded-full border px-3.5 py-3 text-xs font-semibold shadow-lg transition hover:scale-105 ${
            pipOpen
              ? "border-emerald-500/50 bg-emerald-600 text-white"
              : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
          }`}
          title="Pop out Always-on-Top Floating Window (like Google Meet)"
        >
          <PictureInPicture2 className="h-4 w-4" />
          <span className="hidden sm:inline">
            {pipOpen ? "Floating Active" : "Pop Out"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (dragRef.current?.moved) return;
            handleCapture();
          }}
          disabled={capturing}
          className="flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:scale-105 hover:bg-indigo-500 disabled:opacity-60"
          title="Capture Current Page & Report Issue"
        >
          {capturing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Camera className="h-5 w-5" />
          )}
          <span className="hidden sm:inline">Report Issue</span>
        </button>
      </div>

      {/* Area Selection Overlay (Alt+A) */}
      {areaBgSrc && (
        <div
          onPointerDown={(e) => {
            areaStartRef.current = { x: e.clientX, y: e.clientY };
            setAreaRect({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
          }}
          onPointerMove={(e) => {
            if (!areaStartRef.current) return;
            const start = areaStartRef.current;
            setAreaRect({
              x: Math.min(start.x, e.clientX),
              y: Math.min(start.y, e.clientY),
              w: Math.abs(e.clientX - start.x),
              h: Math.abs(e.clientY - start.y),
            });
          }}
          onPointerUp={() => {
            if (!areaStartRef.current || !areaRect) return;
            const rect = areaRect;
            const fullUrl = areaBgSrc;
            areaStartRef.current = null;
            setAreaBgSrc(null);
            setAreaRect(null);

            if (rect.w < 12 || rect.h < 12) return;

            const img = new Image();
            img.onload = () => {
              const scaleX = img.naturalWidth / window.innerWidth;
              const scaleY = img.naturalHeight / window.innerHeight;
              const sx = Math.max(0, Math.round(rect.x * scaleX));
              const sy = Math.max(0, Math.round(rect.y * scaleY));
              const sw = Math.max(1, Math.round(rect.w * scaleX));
              const sh = Math.max(1, Math.round(rect.h * scaleY));

              const cropCanvas = document.createElement("canvas");
              cropCanvas.width = sw;
              cropCanvas.height = sh;
              const ctx = cropCanvas.getContext("2d");
              ctx?.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
              setScreenshotSrc(cropCanvas.toDataURL("image/png"));
            };
            img.src = fullUrl;
          }}
          className="fixed inset-0 z-50 cursor-crosshair select-none bg-black/45"
        >
          <div className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 rounded-full border border-zinc-700 bg-zinc-950 px-4 py-1.5 text-xs font-semibold text-zinc-100">
            Drag to select area • Press Esc to cancel
          </div>
          {areaRect && areaRect.w > 0 && areaRect.h > 0 && (
            <div
              style={{
                left: areaRect.x,
                top: areaRect.y,
                width: areaRect.w,
                height: areaRect.h,
              }}
              className="pointer-events-none fixed border-2 border-indigo-500 bg-indigo-500/15"
            />
          )}
        </div>
      )}

      {/* Annotation & Submission Modal */}
      {screenshotSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex w-full max-w-4xl flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Highlight Issue & Report
                </h2>
                <p className="text-xs text-slate-500">
                  Use Pencil, Arrow, Circle, or Rectangle to mark the problem
                  area.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScreenshotSrc(null);
                  setError(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <AnnotationCanvas ref={canvasRef} backgroundSrc={screenshotSrc} />

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what's wrong or what needs to be fixed..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />

              {error && (
                <p className="text-xs font-medium text-rose-600">{error}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={assignedToId}
                  onChange={(e) => setAssignedToId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="">Assign to: Open (Anyone)</option>
                  {developers.map((dev) => (
                    <option key={dev._id} value={dev._id}>
                      Assign to: {dev.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setScreenshotSrc(null);
                      setError(null);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                    Submit to Dashboard
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
