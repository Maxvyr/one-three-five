"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Info,
  Lock,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";

import { cn } from "@/lib/utils";

type SlotTier = "one" | "three" | "five";
type SlotStatus = "empty" | "ready" | "done";

type Slot = {
  id: string;
  tier: SlotTier;
  text: string;
  status: SlotStatus;
};

const STORAGE_KEY = "one-three-five/protocol";
const HISTORY_KEY = "one-three-five/history";

type DayRecord = {
  date: string;
  slots: Slot[];
};

const SLOT_TEMPLATE: Slot[] = [
  { id: "one-0", tier: "one", text: "", status: "empty" },
  { id: "three-0", tier: "three", text: "", status: "empty" },
  { id: "three-1", tier: "three", text: "", status: "empty" },
  { id: "three-2", tier: "three", text: "", status: "empty" },
  { id: "five-0", tier: "five", text: "", status: "empty" },
  { id: "five-1", tier: "five", text: "", status: "empty" },
  { id: "five-2", tier: "five", text: "", status: "empty" },
  { id: "five-3", tier: "five", text: "", status: "empty" },
  { id: "five-4", tier: "five", text: "", status: "empty" },
];

const tierLabels: Record<SlotTier, string> = {
  one: "The One",
  three: "The Three",
  five: "The Five",
};

const tierAccent: Record<SlotTier, string> = {
  one: "from-orange-400/90 to-amber-500/80",
  three: "from-cyan-400/80 to-sky-500/70",
  five: "from-lime-300/70 to-emerald-400/70",
};

function todayKey() {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}

function createDefaultSlots() {
  return SLOT_TEMPLATE.map((slot) => ({ ...slot }));
}

export default function Home() {
  const [slots, setSlots] = useState<Slot[]>(createDefaultSlots());
  const [hydrated, setHydrated] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [dragging, setDragging] = useState<{ id: string | null; dx: number }>({
    id: null,
    dx: 0,
  });
  const [stickyOne, setStickyOne] = useState(false);
  const [history, setHistory] = useState<DayRecord[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const grouped = useMemo(
    () => ({
      one: slots.filter((s) => s.tier === "one"),
      three: slots.filter((s) => s.tier === "three"),
      five: slots.filter((s) => s.tier === "five"),
    }),
    [slots],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(STORAGE_KEY);
    const storedHistory = localStorage.getItem(HISTORY_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          slots?: Slot[];
          date?: string;
          stickyOne?: boolean;
        };
        setStickyOne(Boolean(parsed.stickyOne));
        if (parsed.date === todayKey() && parsed.slots?.length === 9) {
          setSlots(parsed.slots);
        } else {
          if (parsed.date && parsed.slots?.length === 9) {
            const hasContent = parsed.slots.some((slot) => slot.text.trim().length > 0);
            if (hasContent) {
              setHistory((prev) => {
                const filtered = prev.filter((r) => r.date !== parsed.date);
                return [...filtered, { date: parsed.date!, slots: parsed.slots! }];
              });
            }
          }
          setSlots((prev) =>
            carryOneForward(parsed.slots ?? prev, Boolean(parsed.stickyOne)),
          );
        }
      } catch {
        setSlots(createDefaultSlots());
      }
    }
    if (storedHistory) {
      try {
        const parsedHistory = JSON.parse(storedHistory) as DayRecord[];
        setHistory(parsedHistory);
      } catch {
        setHistory([]);
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const payload = {
      slots,
      date: todayKey(),
      stickyOne,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [slots, stickyOne, hydrated]);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history, hydrated]);

  function carryOneForward(previous: Slot[], shouldStick: boolean) {
    const next = createDefaultSlots();
    if (shouldStick) {
      const lead = previous.find((s) => s.tier === "one");
      if (lead && lead.status !== "done" && lead.text.trim().length > 0) {
        next[0] = { ...next[0], text: lead.text, status: "ready" };
      }
    }
    return next;
  }

  const recordDaySnapshot = useCallback((daySlots: Slot[], date = todayKey()) => {
    const hasContent = daySlots.some((slot) => slot.text.trim().length > 0);
    setHistory((prev) => {
      const existing = prev.find((r) => r.date === date);
      if (!hasContent && existing) return prev;
      const filtered = prev.filter((r) => r.date !== date);
      return [...filtered, { date, slots: daySlots }];
    });
  }, []);

  const endDay = useCallback(() => {
    setSlots((prev) => {
      recordDaySnapshot(prev);
      return carryOneForward(prev, stickyOne);
    });
    vibrate([30, 30, 30]);
  }, [recordDaySnapshot, stickyOne]);

  const exportCsv = useCallback(() => {
    const rows: string[] = [];
    rows.push("date,tier,slot,text,status");
    history.forEach((record) => {
      record.slots
        .filter((slot) => slot.text.trim().length > 0)
        .forEach((slot, indexInTier) => {
          const safe = (val: string) => `"${val.replace(/\"/g, '""')}"`;
          rows.push(
            [
              record.date,
              slot.tier,
              `${slot.tier}-${indexInTier + 1}`,
              safe(slot.text),
              slot.status,
            ].join(","),
          );
        });
    });
    if (rows.length === 1) {
      playSound("error");
      vibrate([60, 30, 60]);
      return;
    }
    const blob = new Blob([rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "135-protocol-history.csv";
    link.click();
    URL.revokeObjectURL(url);
    playSound("lock");
  }, [history]);

  useEffect(() => {
    if (!hydrated) return;
    const now = new Date();
    const midnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
    );
    const delay = midnight.getTime() - now.getTime();
    const id = setTimeout(() => {
      endDay();
    }, delay);
    return () => clearTimeout(id);
  }, [hydrated, endDay]);

  function vibrate(pattern: number | number[]) {
    if (typeof navigator === "undefined" || !navigator.vibrate) return;
    navigator.vibrate(pattern);
  }

  function ensureAudioContext() {
    if (typeof window === "undefined") return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    return audioCtxRef.current;
  }

  function playTone(
    frequency: number,
    duration: number,
    type: OscillatorType = "sawtooth",
    gain = 0.08,
  ) {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    g.gain.value = gain;
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration / 1000);
  }

  function playSound(kind: "lock" | "success" | "error") {
    if (typeof window === "undefined") return;
    ensureAudioContext()?.resume();
    if (kind === "lock") {
      playTone(210, 90, "square", 0.06);
      playTone(120, 140, "square", 0.03);
    } else if (kind === "success") {
      playTone(480, 90, "triangle", 0.06);
      setTimeout(() => playTone(660, 90, "triangle", 0.06), 90);
    } else {
      playTone(90, 120, "sawtooth", 0.05);
      setTimeout(() => playTone(60, 90, "sawtooth", 0.04), 80);
    }
  }

  function startEditing(slot: Slot) {
    setEditingId(slot.id);
    setDraft(slot.text);
    vibrate([10, 10]);
  }

  function confirmDraft() {
    if (!editingId) return;
    const trimmed = draft.trim();
    if (!trimmed) {
      setEditingId(null);
      setDraft("");
      return;
    }
    setSlots((prev) =>
      prev.map((slot) =>
        slot.id === editingId
          ? { ...slot, text: trimmed, status: "ready" }
          : slot,
      ),
    );
    playSound("lock");
    vibrate([15, 30]);
    setEditingId(null);
    setDraft("");
  }

  function completeSlot(slot: Slot) {
    if (slot.status === "empty") return;
    setSlots((prev) =>
      prev.map((item) =>
        item.id === slot.id ? { ...item, status: "done" } : item,
      ),
    );
    playSound("success");
    vibrate([20, 40, 60]);
  }

  function clearSlot(slot: Slot) {
    setSlots((prev) =>
      prev.map((item) =>
        item.id === slot.id ? { ...item, text: "", status: "empty" } : item,
      ),
    );
    playSound("error");
    vibrate([50, 40, 50]);
    if (editingId === slot.id) {
      setEditingId(null);
      setDraft("");
    }
  }

  function handlePointerStart(slot: Slot) {
    setDragging({ id: slot.id, dx: 0 });
    if (audioCtxRef.current) audioCtxRef.current.resume();
  }

  function handlePointerMove(delta: number) {
    setDragging((prev) =>
      prev.id
        ? {
            ...prev,
            dx: Math.max(-140, Math.min(140, delta)),
          }
        : prev,
    );
  }

  function handlePointerEnd(slot: Slot, totalDelta: number) {
    if (dragging.id !== slot.id) return;
    if (totalDelta > 90) {
      completeSlot(slot);
    } else if (totalDelta < -90) {
      clearSlot(slot);
    }
    setDragging({ id: null, dx: 0 });
  }

  const isHydrated = hydrated;

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_-10%,rgba(255,149,5,0.24),transparent_32%),radial-gradient(circle_at_80%_10%,rgba(59,130,246,0.22),transparent_28%)]" />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-5 px-4 pb-8 pt-6 sm:px-5 sm:pb-10 sm:pt-8">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">
              The 1-3-5 Protocol
            </p>
            <h1 className="text-xl font-semibold text-slate-50 sm:text-2xl">
              Slot Edition - Local Only
            </h1>
          </div>
          <div className="flex items-center gap-2 self-start rounded-full bg-slate-800/60 px-3 py-2 text-[11px] text-slate-200 ring-1 ring-white/5 shadow-lg sm:self-auto sm:text-xs">
            <Sparkles className="h-4 w-4 text-amber-300" />
            <span className="font-mono text-[11px] text-slate-200 sm:text-[12px]">
              Rigid - Finite - Satisfying
            </span>
          </div>
        </header>

        <section className="flex flex-col gap-3 rounded-xl border border-white/5 bg-slate-900/60 px-4 py-3 shadow-inner shadow-black/40 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 text-sm text-slate-200">
            <Lock className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="font-semibold text-slate-100 leading-tight">
                No backlog. 9 slots.
              </p>
              <p className="text-xs text-slate-400 leading-snug">
                Swipe right = complete. Swipe left = abandon. Tap to arm a slot.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="group rounded-full border border-white/10 bg-slate-800/70 px-3 py-2 text-[11px] uppercase tracking-tight text-slate-200 transition hover:border-amber-300/70 hover:text-amber-200"
              onClick={() => {
                endDay();
              }}
            >
              <div className="flex items-center gap-2">
                <RotateCcw className="h-3.5 w-3.5" />
                End Day
              </div>
            </button>
            <button
              className="group rounded-full border border-white/10 bg-slate-800/70 px-3 py-2 text-[11px] uppercase tracking-tight text-slate-200 transition hover:border-sky-300/70 hover:text-sky-200"
              onClick={exportCsv}
            >
              <div className="flex items-center gap-2">
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </div>
            </button>
            <div className="rounded-full border border-white/10 bg-slate-800/50 px-3 py-2 text-[11px] font-semibold text-slate-300">
              {history.length} days saved
            </div>
            <label className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-800/60 px-3 py-2 text-[11px] font-semibold text-slate-200">
              <input
                type="checkbox"
                className="accent-amber-300"
                checked={stickyOne}
                onChange={(e) => setStickyOne(e.target.checked)}
              />
              Sticky One
            </label>
          </div>
        </section>

        <div className="flex flex-1 flex-col gap-4">
          <GridSection
            label={tierLabels.one}
            accent={tierAccent.one}
            slots={grouped.one}
            tier="one"
            editingId={editingId}
            draft={draft}
            onDraftChange={setDraft}
            onStartEdit={startEditing}
            onConfirm={confirmDraft}
            onCancelEdit={() => {
              setDraft("");
              setEditingId(null);
            }}
            onSwipe={handlePointerEnd}
            onPointerStart={handlePointerStart}
            onPointerMove={handlePointerMove}
            dragging={dragging}
            hydrated={isHydrated}
          />

          <GridSection
            label={tierLabels.three}
            accent={tierAccent.three}
            slots={grouped.three}
            tier="three"
            editingId={editingId}
            draft={draft}
            onDraftChange={setDraft}
            onStartEdit={startEditing}
            onConfirm={confirmDraft}
            onCancelEdit={() => {
              setDraft("");
              setEditingId(null);
            }}
            onSwipe={handlePointerEnd}
            onPointerStart={handlePointerStart}
            onPointerMove={handlePointerMove}
            dragging={dragging}
            hydrated={isHydrated}
          />

          <GridSection
            label={tierLabels.five}
            accent={tierAccent.five}
            slots={grouped.five}
            tier="five"
            editingId={editingId}
            draft={draft}
            onDraftChange={setDraft}
            onStartEdit={startEditing}
            onConfirm={confirmDraft}
            onCancelEdit={() => {
              setDraft("");
              setEditingId(null);
            }}
            onSwipe={handlePointerEnd}
            onPointerStart={handlePointerStart}
            onPointerMove={handlePointerMove}
            dragging={dragging}
            hydrated={isHydrated}
          />
        </div>

        <footer className="mt-2 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4" />
            <span>00:00 reset - Local-only memory - Vibration friendly</span>
          </div>
          <Volume2 className="h-4 w-4 opacity-60" />
        </footer>
      </main>
    </div>
  );
}

type GridSectionProps = {
  label: string;
  accent: string;
  slots: Slot[];
  tier: SlotTier;
  editingId: string | null;
  draft: string;
  onDraftChange: (value: string) => void;
  onStartEdit: (slot: Slot) => void;
  onConfirm: () => void;
  onCancelEdit: () => void;
  onSwipe: (slot: Slot, delta: number) => void;
  onPointerStart: (slot: Slot) => void;
  onPointerMove: (delta: number) => void;
  dragging: { id: string | null; dx: number };
  hydrated: boolean;
};

function GridSection({
  label,
  accent,
  slots,
  tier,
  editingId,
  draft,
  onDraftChange,
  onStartEdit,
  onConfirm,
  onCancelEdit,
  onSwipe,
  onPointerStart,
  onPointerMove,
  dragging,
  hydrated,
}: GridSectionProps) {
  const gridCols =
    tier === "one"
      ? "grid-cols-1"
      : tier === "three"
        ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
        : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5";

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-baseline gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">
            {label}
          </h2>
          <div
            className={cn(
              "h-[3px] w-20 rounded-full bg-gradient-to-r opacity-80",
              accent,
            )}
          />
        </div>
        <span className="text-[11px] font-mono text-slate-500">
          {slots.filter((s) => s.status !== "empty").length}/{slots.length}
        </span>
      </div>
      <div className={cn("grid gap-3 sm:gap-4", gridCols)}>
        {slots.map((slot) => (
          <SlotCard
            key={slot.id}
            slot={slot}
            isEditing={editingId === slot.id}
            draft={draft}
            onDraftChange={onDraftChange}
            onStartEdit={onStartEdit}
            onConfirm={onConfirm}
            onCancelEdit={onCancelEdit}
            onSwipe={onSwipe}
            onPointerStart={onPointerStart}
            onPointerMove={onPointerMove}
            draggingDx={dragging.id === slot.id ? dragging.dx : 0}
            hydrated={hydrated}
          />
        ))}
      </div>
    </section>
  );
}

type SlotCardProps = {
  slot: Slot;
  isEditing: boolean;
  draft: string;
  onDraftChange: (val: string) => void;
  onStartEdit: (slot: Slot) => void;
  onConfirm: () => void;
  onCancelEdit: () => void;
  onSwipe: (slot: Slot, delta: number) => void;
  onPointerStart: (slot: Slot) => void;
  onPointerMove: (delta: number) => void;
  draggingDx: number;
  hydrated: boolean;
};

function SlotCard({
  slot,
  isEditing,
  draft,
  onDraftChange,
  onStartEdit,
  onConfirm,
  onCancelEdit,
  onSwipe,
  onPointerStart,
  onPointerMove,
  draggingDx,
  hydrated,
}: SlotCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [startX, setStartX] = useState<number | null>(null);

  const heightClass =
    slot.tier === "one"
      ? "min-h-[130px] sm:min-h-[150px]"
      : slot.tier === "three"
        ? "min-h-[110px] sm:min-h-[125px]"
        : "min-h-[110px] sm:min-h-[120px]";

  const statusTint =
    slot.status === "done"
      ? "border-emerald-400/80 shadow-[0_0_0_1px_rgba(52,211,153,0.25),0_10px_40px_-20px_rgba(52,211,153,0.55)]"
      : slot.status === "ready"
        ? "border-amber-300/70 shadow-[0_0_0_1px_rgba(251,191,36,0.25),0_10px_40px_-20px_rgba(251,191,36,0.45)]"
        : "border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]";

  const textMuted = slot.status === "empty" ? "text-slate-500" : "text-slate-50";

  const swipeFraction = Math.min(Math.abs(draggingDx) / 140, 1);

  return (
    <div
      ref={ref}
      className={cn(
        "slot-card group relative overflow-hidden rounded-xl border ring-1 ring-white/10 bg-gradient-to-br from-slate-900/85 via-slate-900/75 to-slate-950/85",
        "transition-all duration-200 ease-out",
        "shadow-[0_10px_30px_-18px_rgba(0,0,0,0.8)]",
        heightClass,
        statusTint,
      )}
      onPointerDown={(event) => {
        setStartX(event.clientX);
        onPointerStart(slot);
      }}
      onPointerMove={(event) => {
        if (startX === null) return;
        const delta = event.clientX - startX;
        onPointerMove(delta);
      }}
      onPointerUp={(event) => {
        if (startX === null) return;
        const delta = event.clientX - startX;
        onSwipe(slot, delta);
        setStartX(null);
        onPointerMove(0);
      }}
      onPointerLeave={() => {
        setStartX(null);
        onSwipe(slot, 0);
      }}
      onClick={() => {
        if (slot.status === "done") return;
        onStartEdit(slot);
      }}
    >
      <div
        className="absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          background:
            "repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 6px, transparent 6px, transparent 14px)",
        }}
      />

      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-r opacity-0 transition-opacity duration-200",
          draggingDx > 0
            ? "from-emerald-500/25 to-transparent"
            : draggingDx < 0
              ? "from-transparent to-rose-600/25"
              : "",
        )}
        style={{ opacity: swipeFraction * 0.9 }}
      />

      <div
        className="absolute inset-0 opacity-30"
        style={{
          background:
            "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.08), transparent 45%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.06), transparent 40%)",
        }}
      />

      <div
        className={cn(
          "absolute inset-x-3 top-2 h-[3px] rounded-full bg-gradient-to-r opacity-60",
          tierAccent[slot.tier],
        )}
      />

      <div
        className="slot-lid pointer-events-none absolute inset-x-0 top-0 h-full opacity-0"
        data-state={slot.status}
      />

      <div
        className="relative flex h-full flex-col justify-between px-4 pb-3 pt-5"
        style={{
          transform:
            swipeFraction > 0
              ? `translateX(${draggingDx * 0.25}px) rotate(${draggingDx * 0.015}deg)`
              : undefined,
        }}
      >
        <div className="flex items-start justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
            {slot.tier === "one"
              ? "Priority Core"
              : slot.tier === "three"
                ? "Secondary"
                : "Tactical"}
          </span>
          <span
            className={cn(
              "rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide",
              slot.status === "done"
                ? "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/50"
                : slot.status === "ready"
                  ? "bg-amber-300/15 text-amber-200 ring-1 ring-amber-300/40"
                  : "bg-slate-800/80 text-slate-400 ring-1 ring-white/5",
            )}
          >
            {slot.status === "done"
              ? "Locked In"
              : slot.status === "ready"
                ? "Armed"
                : "Empty Slot"}
          </span>
        </div>

        <div className="flex-1 pb-2 pt-3">
          {isEditing ? (
            <textarea
              autoFocus
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              onBlur={onConfirm}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onConfirm();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  onCancelEdit();
                }
              }}
              className="h-full w-full resize-none rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-50 outline-none ring-1 ring-amber-300/60 placeholder:text-slate-500"
              placeholder="Type your task..."
            />
          ) : (
            <p
              className={cn(
                "text-lg font-semibold leading-snug transition-colors",
                textMuted,
                slot.status === "done" ? "line-through decoration-emerald-300/90" : "",
              )}
            >
              {hydrated ? slot.text || "Empty Slot" : "..."}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-slate-500">
          <span>
            {slot.status === "empty"
              ? "Tap to arm"
              : slot.status === "ready"
                ? "Swipe -> complete"
                : "Hold position"}
          </span>
          {!isEditing && slot.status !== "empty" && (
            <span className="text-slate-400">
              {draggingDx > 0 ? "Completing..." : draggingDx < 0 ? "Clearing..." : "Swipe"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
