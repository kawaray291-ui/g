import { useRef, useState, useCallback, useEffect } from 'react';
import { ZoomIn, ZoomOut, Maximize, RotateCw, Tag, Trash2, RefreshCw } from 'lucide-react';
import { Island, Machine, MachineNote } from '../types';
import MachineCell from './MachineCell';

const CANVAS_W = 3000;
const CANVAS_H = 2000;
const CELL_W = 86;
const CELL_H = 70;
const CELL_VISUAL_W = 80;
const CELL_VISUAL_H = 64;
const LABEL_H = 32;
const MIN_SCALE = 0.2;
const MAX_SCALE = 4;
const ROTATE_SNAP = 15;

interface Props {
  islands: Island[];
  machines: Machine[];
  notes: MachineNote[];
  isEditMode: boolean;
  onMachineMove: (machineId: string, x: number, y: number) => void;
  onMachineRotate: (machineId: string, rotation: number) => void;
  onMachineEdit: (machineId: string) => void;
  onMachineDelete: (machineId: string) => void;
  onMachineTap: (machineId: string) => void;
  registerFit?: (fn: () => void) => void;
}

function getMachineDefaultPos(machine: Machine, island: Island): { x: number; y: number } {
  return {
    x: island.x + machine.pos * CELL_W,
    y: island.y + LABEL_H + machine.side * CELL_H,
  };
}

function clampScale(s: number) {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));
}

function normalizeAngle(deg: number) {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export default function FloorMapCanvas({
  islands, machines, notes,
  isEditMode,
  onMachineMove, onMachineRotate, onMachineEdit, onMachineDelete, onMachineTap,
  registerFit,
}: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 20, y: 20 });
  const [scale, setScale] = useState(1);
  const [localMachinePos, setLocalMachinePos] = useState<Record<string, { x: number; y: number }>>({});
  const [localRotation, setLocalRotation] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const panRef2 = useRef({ x: 20, y: 20 });
  const scaleRef = useRef(1);
  panRef2.current = pan;
  scaleRef.current = scale;

  // 編集モードを抜けたら選択解除
  useEffect(() => {
    if (!isEditMode) setSelectedId(null);
  }, [isEditMode]);

  const dragPanRef = useRef<{
    startPtrX: number; startPtrY: number; startPanX: number; startPanY: number;
  } | null>(null);

  const machineDragRef = useRef<{
    machineId: string;
    startPtrX: number; startPtrY: number;
    startX: number; startY: number;
    moved: boolean;
  } | null>(null);

  const rotateRef = useRef<{
    machineId: string;
    centerX: number; centerY: number;
    moved: boolean;
  } | null>(null);

  const pointerMapRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    initDist: number;
    initScale: number;
    midX: number; midY: number;
    initPanX: number; initPanY: number;
  } | null>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const prevScale = scaleRef.current;
      const prevPan = panRef2.current;
      const newScale = clampScale(prevScale * factor);
      const canvasX = (cx - prevPan.x) / prevScale;
      const canvasY = (cy - prevPan.y) / prevScale;
      const newPan = { x: cx - canvasX * newScale, y: cy - canvasY * newScale };
      panRef2.current = newPan;
      scaleRef.current = newScale;
      setPan(newPan);
      setScale(newScale);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  function applyZoom(factor: number) {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const prevScale = scaleRef.current;
    const prevPan = panRef2.current;
    const newScale = clampScale(prevScale * factor);
    const canvasX = (cx - prevPan.x) / prevScale;
    const canvasY = (cy - prevPan.y) / prevScale;
    const newPan = { x: cx - canvasX * newScale, y: cy - canvasY * newScale };
    panRef2.current = newPan;
    scaleRef.current = newScale;
    setPan(newPan);
    setScale(newScale);
  }

  const getMachinePos = useCallback((machine: Machine): { x: number; y: number } => {
    if (localMachinePos[machine.id]) return localMachinePos[machine.id];
    if (machine.x !== undefined && machine.y !== undefined) return { x: machine.x, y: machine.y };
    const island = islands.find(i => i.id === machine.islandId);
    if (!island) return { x: 0, y: 0 };
    return getMachineDefaultPos(machine, island);
  }, [localMachinePos, islands]);

  // 全台が収まるよう pan/scale を調整
  const fitToContent = useCallback(() => {
    const el = viewportRef.current;
    if (!el || machines.length === 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    machines.forEach(m => {
      const p = getMachinePos(m);
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + CELL_VISUAL_W);
      maxY = Math.max(maxY, p.y + CELL_VISUAL_H);
    });
    const pad = 60;
    const w = maxX - minX + pad * 2;
    const h = maxY - minY + pad * 2;
    const newScale = clampScale(Math.min(rect.width / w, rect.height / h));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const newPan = { x: rect.width / 2 - centerX * newScale, y: rect.height / 2 - centerY * newScale };
    panRef2.current = newPan;
    scaleRef.current = newScale;
    setPan(newPan);
    setScale(newScale);
  }, [machines, getMachinePos]);

  // 親へ fit 関数を公開 & 初回オートフィット
  useEffect(() => {
    registerFit?.(fitToContent);
  }, [registerFit, fitToContent]);

  const didAutoFitRef = useRef(false);
  useEffect(() => {
    if (didAutoFitRef.current || machines.length === 0) return;
    didAutoFitRef.current = true;
    const id = requestAnimationFrame(() => fitToContent());
    return () => cancelAnimationFrame(id);
  }, [machines.length, fitToContent]);

  const machineColorMap = new Map(
    islands.map(isl => [isl.id, isl.machineType === 'pachinko' ? '#2563eb' : '#7c3aed'])
  );

  const handleViewportPointerDown = useCallback((e: React.PointerEvent) => {
    pointerMapRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ptrs = Array.from(pointerMapRef.current.values());

    if (ptrs.length >= 2) {
      dragPanRef.current = null;
      machineDragRef.current = null;
      rotateRef.current = null;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const [p1, p2] = ptrs;
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      pinchRef.current = {
        initDist: dist,
        initScale: scaleRef.current,
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
        initPanX: panRef2.current.x,
        initPanY: panRef2.current.y,
      };
      return;
    }

    if ((e.target as HTMLElement).closest('[data-fl]')) return;
    // 空きキャンバスのタップ／パン開始 → 選択解除
    setSelectedId(null);
    dragPanRef.current = {
      startPtrX: e.clientX, startPtrY: e.clientY,
      startPanX: panRef2.current.x, startPanY: panRef2.current.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const handleViewportPointerMove = useCallback((e: React.PointerEvent) => {
    pointerMapRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ptrs = Array.from(pointerMapRef.current.values());

    if (ptrs.length >= 2 && pinchRef.current) {
      const [p1, p2] = ptrs;
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const { initDist, initScale, midX, midY, initPanX, initPanY } = pinchRef.current;
      const newScale = clampScale(initScale * (dist / initDist));
      const canvasX = (midX - initPanX) / initScale;
      const canvasY = (midY - initPanY) / initScale;
      const newPan = { x: midX - canvasX * newScale, y: midY - canvasY * newScale };
      panRef2.current = newPan;
      scaleRef.current = newScale;
      setPan(newPan);
      setScale(newScale);
      return;
    }

    if (rotateRef.current) {
      const rect = viewportRef.current!.getBoundingClientRect();
      const canvasX = (e.clientX - rect.left - panRef2.current.x) / scaleRef.current;
      const canvasY = (e.clientY - rect.top - panRef2.current.y) / scaleRef.current;
      const { centerX, centerY } = rotateRef.current;
      let deg = Math.atan2(canvasY - centerY, canvasX - centerX) * 180 / Math.PI + 90;
      deg = normalizeAngle(Math.round(deg / ROTATE_SNAP) * ROTATE_SNAP);
      rotateRef.current.moved = true;
      const id = rotateRef.current.machineId;
      setLocalRotation(prev => ({ ...prev, [id]: deg }));
      return;
    }

    if (dragPanRef.current) {
      const dx = e.clientX - dragPanRef.current.startPtrX;
      const dy = e.clientY - dragPanRef.current.startPtrY;
      const newPan = { x: dragPanRef.current.startPanX + dx, y: dragPanRef.current.startPanY + dy };
      panRef2.current = newPan;
      setPan(newPan);
    }

    if (machineDragRef.current) {
      const screenDx = e.clientX - machineDragRef.current.startPtrX;
      const screenDy = e.clientY - machineDragRef.current.startPtrY;
      if (Math.abs(screenDx) > 4 || Math.abs(screenDy) > 4) machineDragRef.current.moved = true;
      const dx = screenDx / scaleRef.current;
      const dy = screenDy / scaleRef.current;
      const id = machineDragRef.current.machineId;
      setLocalMachinePos(prev => ({
        ...prev,
        [id]: {
          x: Math.max(0, machineDragRef.current!.startX + dx),
          y: Math.max(0, machineDragRef.current!.startY + dy),
        },
      }));
    }
  }, []);

  const handleViewportPointerUp = useCallback((e: React.PointerEvent) => {
    pointerMapRef.current.delete(e.pointerId);
    if (pointerMapRef.current.size < 2) pinchRef.current = null;
    dragPanRef.current = null;

    if (rotateRef.current) {
      const { machineId, moved } = rotateRef.current;
      if (moved && localRotation[machineId] !== undefined) {
        onMachineRotate(machineId, localRotation[machineId]);
      }
      rotateRef.current = null;
    }

    if (machineDragRef.current) {
      const { machineId, moved } = machineDragRef.current;
      if (moved && localMachinePos[machineId]) {
        onMachineMove(machineId, localMachinePos[machineId].x, localMachinePos[machineId].y);
      } else if (!moved) {
        setSelectedId(machineId);
      }
      machineDragRef.current = null;
    }
  }, [localMachinePos, localRotation, onMachineMove, onMachineRotate]);

  const startMachineDrag = useCallback((e: React.PointerEvent, machine: Machine) => {
    if (!isEditMode) return;
    e.stopPropagation();
    const pos = localMachinePos[machine.id]
      ?? (machine.x !== undefined && machine.y !== undefined
        ? { x: machine.x, y: machine.y }
        : (() => {
            const isl = islands.find(i => i.id === machine.islandId);
            return isl ? getMachineDefaultPos(machine, isl) : { x: 0, y: 0 };
          })());
    machineDragRef.current = {
      machineId: machine.id,
      startPtrX: e.clientX, startPtrY: e.clientY,
      startX: pos.x, startY: pos.y,
      moved: false,
    };
    viewportRef.current?.setPointerCapture(e.pointerId);
  }, [isEditMode, localMachinePos, islands]);

  const startRotate = useCallback((e: React.PointerEvent, machine: Machine, pos: { x: number; y: number }) => {
    e.stopPropagation();
    rotateRef.current = {
      machineId: machine.id,
      centerX: pos.x + CELL_VISUAL_W / 2,
      centerY: pos.y + CELL_VISUAL_H / 2,
      moved: false,
    };
    viewportRef.current?.setPointerCapture(e.pointerId);
  }, []);

  const noteMap = new Map(notes.map(n => [n.machineId, n]));

  return (
    <div
      ref={viewportRef}
      className="flex-1 overflow-hidden bg-slate-200 relative"
      style={{ touchAction: 'none', userSelect: 'none' }}
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
    >
      <div
        style={{
          width: CANVAS_W, height: CANVAS_H,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: '0 0',
          position: 'relative',
        }}
      >
        {/* グリッド背景 */}
        <svg className="absolute inset-0 opacity-20" width={CANVAS_W} height={CANVAS_H}>
          <defs>
            <pattern id="fl-grid" width="60" height="60" patternUnits="userSpaceOnUse">
              <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#94a3b8" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#fl-grid)" />
        </svg>

        {/* 台セル（個別） */}
        {machines.map(machine => {
          const pos = getMachinePos(machine);
          const color = machineColorMap.get(machine.islandId) ?? '#6b7280';
          const note = noteMap.get(machine.id);
          const rotation = localRotation[machine.id] ?? machine.rotation ?? 0;
          const selected = isEditMode && selectedId === machine.id;
          return (
            <div key={machine.id}>
              {/* 回転する台ラッパー */}
              <div
                data-fl={`machine-${machine.id}`}
                style={{
                  position: 'absolute', left: pos.x, top: pos.y,
                  transform: rotation ? `rotate(${rotation}deg)` : undefined,
                  transformOrigin: 'center',
                }}
              >
                <MachineCell
                  machine={machine}
                  note={note}
                  islandColor={color}
                  isEditMode={isEditMode}
                  selected={selected}
                  onPointerDown={e => startMachineDrag(e, machine)}
                  onClick={isEditMode ? () => {} : () => onMachineTap(machine.id)}
                />
                {/* 回転ハンドル（選択中のみ・台と一緒に回る） */}
                {selected && (
                  <div
                    data-fl={`rotate-${machine.id}`}
                    onPointerDown={e => startRotate(e, machine, pos)}
                    className="absolute left-1/2 -translate-x-1/2 -top-7 w-6 h-6 rounded-full bg-blue-600 text-white shadow flex items-center justify-center cursor-grab active:cursor-grabbing"
                    title="ドラッグで回転（15°刻み）"
                  >
                    <RotateCw size={14} />
                  </div>
                )}
              </div>

              {/* 操作ツールバー（選択中のみ・回転しない） */}
              {selected && (
                <div
                  data-fl={`toolbar-${machine.id}`}
                  onPointerDown={e => e.stopPropagation()}
                  className="absolute z-20 flex gap-1 bg-white rounded-lg shadow-lg border border-gray-200 p-1"
                  style={{ left: pos.x, top: pos.y + CELL_VISUAL_H + 8 }}
                >
                  <button
                    className="flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-blue-700 active:bg-blue-50"
                    onClick={() => onMachineEdit(machine.id)}
                  >
                    <Tag size={13} />機種
                  </button>
                  <button
                    className="flex items-center px-2 py-1.5 rounded-md text-xs font-medium text-gray-600 active:bg-gray-100"
                    onClick={() => { setLocalRotation(prev => ({ ...prev, [machine.id]: 0 })); onMachineRotate(machine.id, 0); }}
                    title="回転をリセット"
                  >
                    <RefreshCw size={13} />
                  </button>
                  <button
                    className="flex items-center px-2 py-1.5 rounded-md text-xs font-medium text-red-500 active:bg-red-50"
                    onClick={() => { setSelectedId(null); onMachineDelete(machine.id); }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ズーム・フィットコントロール */}
      <div className="absolute bottom-4 left-4 flex flex-col items-center gap-1 z-10">
        <button
          className="w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center active:bg-gray-100 text-gray-700"
          onClick={fitToContent}
          aria-label="全体表示"
        >
          <Maximize size={17} />
        </button>
        <button
          className="w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center active:bg-gray-100 text-gray-700"
          onClick={() => applyZoom(1.3)}
          aria-label="拡大"
        >
          <ZoomIn size={18} />
        </button>
        <span className="text-xs text-gray-600 bg-white/80 rounded-full px-1.5 py-0.5 shadow tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <button
          className="w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center active:bg-gray-100 text-gray-700"
          onClick={() => applyZoom(1 / 1.3)}
          aria-label="縮小"
        >
          <ZoomOut size={18} />
        </button>
      </div>

      {/* 編集モードの操作ヒント */}
      {isEditMode && machines.length > 0 && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 bg-black/60 text-white text-[11px] px-3 py-1.5 rounded-full pointer-events-none">
          台をタップで選択・ドラッグで移動／ハンドルで回転
        </div>
      )}

      {machines.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="text-sm text-gray-400">右下の ＋ から台を追加してください</p>
        </div>
      )}
    </div>
  );
}
