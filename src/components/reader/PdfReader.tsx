import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize, Minimize, Minus, Moon, Plus, Sun, MoveHorizontal } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import type { MouseEvent, TouchEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  url: string;
  accessToken?: string;
  bookId: string;
  title: string;
  onPageCount?: (n: number) => void;
}

export default function PdfReader({ url, accessToken, bookId, title, onPageCount }: Props) {
  const shellRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTask = useRef<RenderTask | null>(null);
  const touchGesture = useRef<{ startX: number; startY: number; moved: boolean } | null>(null);
  const ignoreClickUntil = useRef(0);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [night, setNight] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pageInput, setPageInput] = useState("1");
  const storageKey = `gw-progress-${bookId}`;

  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const task = pdfjs.getDocument({
          url,
          ...(accessToken ? { httpHeaders: { Authorization: `Bearer ${accessToken}` } } : {}),
        });
        task.onProgress = (p: { loaded: number; total: number }) => {
          if (p.total) setProgress(Math.round((p.loaded / p.total) * 100));
        };
        loaded = await task.promise;
        if (cancelled) { void loaded.cleanup(); return; }
        setDoc(loaded);
        onPageCount?.(loaded.numPages);
        const saved = Number(localStorage.getItem(storageKey));
        if (saved >= 1 && saved <= loaded.numPages) setPage(saved);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error && e.name === "InvalidPDFException" ? "This file isn't a valid PDF." : "We couldn't load this book. Check your connection and try again.");
      }
    })();
    return () => {
      cancelled = true;
      void loaded?.cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, accessToken]);

  const render = useCallback(async () => {
    if (!doc || !canvasRef.current || !stageRef.current) return;
    const p = await doc.getPage(page);
    const base = p.getViewport({ scale: 1 });
    const available = stageRef.current.clientWidth - 16;
    const scale = zoom === "fit" ? Math.max(0.3, available / base.width) : zoom;
    const dpr = window.devicePixelRatio || 1;
    const viewport = p.getViewport({ scale: scale * dpr });
    const canvas = canvasRef.current;
    renderTask.current?.cancel();
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.width = `${viewport.width / dpr}px`;
    canvas.style.height = `${viewport.height / dpr}px`;
    const task = p.render({ canvasContext: canvas.getContext("2d")!, viewport });
    renderTask.current = task;
    try {
      await task.promise;
    } catch {
      /* cancelled */
    }
  }, [doc, page, zoom]);

  useEffect(() => {
    render();
    setPageInput(String(page));
    if (doc) localStorage.setItem(storageKey, String(page));
  }, [render, page, doc, storageKey]);

  useEffect(() => {
    const onResize = () => zoom === "fit" && render();
    window.addEventListener("resize", onResize);
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [render, zoom]);

  const total = doc?.numPages ?? 0;
  const go = useCallback((n: number) => setPage((cur) => Math.min(Math.max(1, n), total || cur)), [total]);

  const handleStageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (Date.now() < ignoreClickUntil.current || zoom !== "fit" || !canvasRef.current) return;
    const pageBounds = canvasRef.current.getBoundingClientRect();
    if (
      event.clientX < pageBounds.left || event.clientX > pageBounds.right ||
      event.clientY < pageBounds.top || event.clientY > pageBounds.bottom
    ) return;
    const position = (event.clientX - pageBounds.left) / pageBounds.width;
    if (position <= 0.3) go(page - 1);
    else if (position >= 0.7) go(page + 1);
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches.item(0);
    if (!touch) return;
    ignoreClickUntil.current = 0;
    touchGesture.current = { startX: touch.clientX, startY: touch.clientY, moved: false };
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches.item(0);
    const gesture = touchGesture.current;
    if (!touch || !gesture) return;
    if (Math.abs(touch.clientX - gesture.startX) > 10 || Math.abs(touch.clientY - gesture.startY) > 10) {
      gesture.moved = true;
    }
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const gesture = touchGesture.current;
    const touch = event.changedTouches.item(0);
    touchGesture.current = null;
    if (!gesture || !touch) return;
    const deltaX = touch.clientX - gesture.startX;
    const deltaY = touch.clientY - gesture.startY;
    if (gesture.moved || Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
      ignoreClickUntil.current = Date.now() + 500;
    }
    if (zoom !== "fit" || Math.abs(deltaX) <= 50 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    go(deltaX < 0 ? page + 1 : page - 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") go(page + 1);
      if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page]);

  const currentScale = typeof zoom === "number" ? zoom : 1;
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else shellRef.current?.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div ref={shellRef} className={cn("flex h-full flex-col bg-background text-foreground", night && "dark")}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft /></Button>
          <form onSubmit={(e) => { e.preventDefault(); go(Number(pageInput) || 1); }} className="flex items-center gap-1 text-sm">
            <input value={pageInput} onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))} inputMode="numeric" aria-label="Page number" className="h-8 w-12 rounded-md border border-input bg-background text-center" />
            <span className="text-muted-foreground">/ {total || "–"}</span>
          </form>
          <Button size="icon" variant="ghost" onClick={() => go(page + 1)} disabled={!total || page >= total} aria-label="Next page"><ChevronRight /></Button>
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={() => setZoom(Math.max(0.5, +(currentScale - 0.25).toFixed(2)))} aria-label="Zoom out"><Minus /></Button>
          <span className="w-12 text-center text-xs text-muted-foreground">{zoom === "fit" ? "Fit" : `${Math.round(currentScale * 100)}%`}</span>
          <Button size="icon" variant="ghost" onClick={() => setZoom(Math.min(4, +(currentScale + 0.25).toFixed(2)))} aria-label="Zoom in"><Plus /></Button>
          <Button size="icon" variant={zoom === "fit" ? "secondary" : "ghost"} onClick={() => setZoom("fit")} aria-label="Fit to width"><MoveHorizontal /></Button>
          <Button size="icon" variant="ghost" onClick={() => setNight((n) => !n)} aria-label={night ? "Light mode" : "Dark mode"}>{night ? <Sun /> : <Moon />}</Button>
          <Button size="icon" variant="ghost" onClick={toggleFs} aria-label="Fullscreen">{fullscreen ? <Minimize /> : <Maximize />}</Button>
        </div>
      </div>

      <div
        ref={stageRef}
        onClick={handleStageClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { touchGesture.current = null; }}
        className="relative flex-1 overflow-auto bg-muted pb-16"
      >
        {error ? (
          <div className="flex h-full items-center justify-center p-6 text-center">
            <div>
              <p className="font-display text-xl">Unable to open “{title}”</p>
              <p className="mt-2 text-sm text-muted-foreground">{error}</p>
              <Button className="mt-5" onClick={() => window.location.reload()}>Try again</Button>
            </div>
          </div>
        ) : !doc ? (
          <div className="flex h-full flex-col items-center justify-center gap-3">
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-border">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress || 8}%` }} />
            </div>
            <p className="text-sm text-muted-foreground">Opening book… {progress ? `${progress}%` : ""}</p>
          </div>
        ) : (
          <div className="flex min-w-fit justify-center p-2 sm:p-4">
            <canvas ref={canvasRef} className={cn("bg-paper shadow-book", night && "pdf-night")} />
          </div>
        )}
      </div>
      <nav aria-label="Page navigation" className="fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border bg-card px-3 text-card-foreground">
        <Button className="h-12 min-w-0 gap-2 px-3 sm:px-5" variant="outline" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-5 w-5 shrink-0" />
          <span>Previous</span>
        </Button>
        <span className="min-w-14 text-center text-sm tabular-nums" aria-live="polite">{page} / {total || "–"}</span>
        <Button className="h-12 min-w-0 gap-2 px-3 sm:px-5" variant="outline" onClick={() => go(page + 1)} disabled={!total || page >= total} aria-label="Next page">
          <span>Next</span>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </Button>
      </nav>
    </div>
  );
}
