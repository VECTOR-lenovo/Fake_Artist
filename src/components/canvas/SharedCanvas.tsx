import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type {
  DrawingStroke,
  DrawingTool,
  LiveStrokeBroadcast,
  StrokePoint,
} from '../../types/game';

interface SharedCanvasProps {
  strokes: DrawingStroke[];
  livePeers?: Map<string, LiveStrokeBroadcast>;
  canDraw: boolean;
  activeTool?: DrawingTool;
  activeColor?: string;
  activeSize?: number;
  currentPlayerId?: string;
  roundNumber?: number;
  turnIndex?: number;
  onCommitStroke?: (stroke: {
    tool: DrawingTool;
    color: string;
    size: number;
    points: StrokePoint[];
  }) => void;
  onBroadcastLiveStroke?: (stroke: LiveStrokeBroadcast) => void;
  className?: string;
}

function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  tool: DrawingTool,
  color: string,
  baseSize: number,
  width: number,
  height: number
): void {
  if (points.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, (baseSize / 760) * width);

  if (tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
  }

  if (points.length === 1) {
    const px = points[0].x * width;
    const py = points[0].y * height;
    ctx.beginPath();
    ctx.arc(px, py, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x * width, points[0].y * height);

  for (let i = 1; i < points.length - 1; i++) {
    const currX = points[i].x * width;
    const currY = points[i].y * height;
    const nextX = points[i + 1].x * width;
    const nextY = points[i + 1].y * height;
    const midX = (currX + nextX) / 2;
    const midY = (currY + nextY) / 2;
    ctx.quadraticCurveTo(currX, currY, midX, midY);
  }

  const last = points[points.length - 1];
  ctx.lineTo(last.x * width, last.y * height);
  ctx.stroke();
  ctx.restore();
}

export function SharedCanvas({
  strokes,
  livePeers,
  canDraw,
  activeTool = 'pencil',
  activeColor = '#F8FAFC',
  activeSize = 7,
  currentPlayerId = '',
  roundNumber = 1,
  turnIndex = 0,
  onCommitStroke,
  onBroadcastLiveStroke,
  className = '',
}: SharedCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 760, height: 570 });
  const [draftPoints, setDraftPoints] = useState<StrokePoint[]>([]);

  const isDrawingRef = useRef(false);
  const draftPointsRef = useRef<StrokePoint[]>([]);
  const draftTempIdRef = useRef('');
  const lastBroadcastMsRef = useRef(0);

  // Observe responsive container width/height
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDimensions({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(container);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Cancel any in-flight stroke immediately if player's turn ends
  useEffect(() => {
    if (!canDraw && isDrawingRef.current) {
      isDrawingRef.current = false;
      const pts = draftPointsRef.current;
      draftPointsRef.current = [];
      setDraftPoints([]);
      if (pts.length > 0 && draftTempIdRef.current) {
        onBroadcastLiveStroke?.({
          strokeTempId: draftTempIdRef.current,
          playerId: currentPlayerId,
          roundNumber,
          tool: activeTool,
          color: activeColor,
          size: activeSize,
          points: [],
          isComplete: true,
        });
      }
    }
  }, [
    canDraw,
    activeColor,
    activeSize,
    activeTool,
    currentPlayerId,
    onBroadcastLiveStroke,
    roundNumber,
  ]);

  // Repaint canvas on any stroke or viewport update
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const w = Math.max(1, Math.floor(dimensions.width));
    const h = Math.max(1, Math.floor(dimensions.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (const s of strokes) {
      drawSmoothStroke(ctx, s.points, s.tool, s.color, s.size, w, h);
    }

    if (livePeers) {
      for (const peerStroke of livePeers.values()) {
        if (!peerStroke.isComplete && peerStroke.points.length > 0) {
          drawSmoothStroke(
            ctx,
            peerStroke.points,
            peerStroke.tool,
            peerStroke.color,
            peerStroke.size,
            w,
            h
          );
        }
      }
    }

    if (draftPoints.length > 0) {
      drawSmoothStroke(ctx, draftPoints, activeTool, activeColor, activeSize, w, h);
    }
  }, [
    strokes,
    livePeers,
    draftPoints,
    dimensions,
    activeTool,
    activeColor,
    activeSize,
  ]);

  const extractPoint = useCallback((e: ReactPointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) };
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not register hardware pointerId
    }

    const pt = extractPoint(e);
    isDrawingRef.current = true;
    draftTempIdRef.current = `${currentPlayerId}-${Date.now()}`;
    draftPointsRef.current = [pt];
    setDraftPoints([pt]);

    lastBroadcastMsRef.current = Date.now();
    onBroadcastLiveStroke?.({
      strokeTempId: draftTempIdRef.current,
      playerId: currentPlayerId,
      roundNumber,
      tool: activeTool,
      color: activeColor,
      size: activeSize,
      points: [pt],
      isComplete: false,
    });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || !isDrawingRef.current) return;
    e.preventDefault();

    const pt = extractPoint(e);
    const current = draftPointsRef.current;
    const prev = current[current.length - 1];
    if (prev) {
      const dx = pt.x - prev.x;
      const dy = pt.y - prev.y;
      if (dx * dx + dy * dy < 0.000004) return;
    }

    const nextPts = [...current, pt];
    draftPointsRef.current = nextPts;
    setDraftPoints(nextPts);

    const now = Date.now();
    if (now - lastBroadcastMsRef.current >= 38) {
      lastBroadcastMsRef.current = now;
      onBroadcastLiveStroke?.({
        strokeTempId: draftTempIdRef.current,
        playerId: currentPlayerId,
        roundNumber,
        tool: activeTool,
        color: activeColor,
        size: activeSize,
        points: nextPts,
        isComplete: false,
      });
    }
  };

  const finalizeDraftStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    const pts = draftPointsRef.current;
    draftPointsRef.current = [];
    setDraftPoints([]);

    if (pts.length > 0 && canDraw) {
      onCommitStroke?.({
        tool: activeTool,
        color: activeColor,
        size: activeSize,
        points: pts,
      });
    }

    if (draftTempIdRef.current) {
      onBroadcastLiveStroke?.({
        strokeTempId: draftTempIdRef.current,
        playerId: currentPlayerId,
        roundNumber,
        tool: activeTool,
        color: activeColor,
        size: activeSize,
        points: [],
        isComplete: true,
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-violet-500/25 bg-[#12172B] shadow-inner ${className}`}
      style={{
        backgroundImage:
          'radial-gradient(rgba(148, 163, 184, 0.09) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <canvas
        ref={canvasRef}
        data-testid="drawing-canvas"
        data-can-draw={canDraw ? 'true' : 'false'}
        data-stroke-count={strokes.length}
        data-turn-index={turnIndex}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finalizeDraftStroke}
        onPointerCancel={finalizeDraftStroke}
        style={{ touchAction: canDraw ? 'none' : 'pan-y' }}
        className={`h-full w-full block ${
          canDraw ? 'cursor-crosshair' : 'cursor-not-allowed'
        }`}
      />
    </div>
  );
}
