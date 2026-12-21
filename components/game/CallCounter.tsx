"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { CheckCircle2, Circle, PhoneCall, Undo2 } from "lucide-react";
import { addQuickCalls, undoQuickCall } from "@/app/(app)/plan/actions";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";

/**
 * Today's calls against the goal, and "+1 call": one tap after every call with someone who isn't a client yet.
 * The number moves at once; taps made while one is being saved go together in the next save.
 */
export function CallCounter({
  label,
  note,
  done,
  target,
  quick,
}: {
  label: string;
  /** where the goal comes from */
  note?: string;
  /** all of today's calls: written with a client, and quick */
  done: number;
  target: number;
  /** today's quick ones: these can be taken back */
  quick: number;
}) {
  const { t } = useI18n();
  const [shown, move] = useOptimistic({ done, quick }, (now, by: number) => ({ done: Math.max(0, now.done + by), quick: Math.max(0, now.quick + by) }));
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();
  const waiting = useRef(0);
  const saving = useRef<Promise<boolean> | null>(null);

  /** Saves the taps that wait, until none are left. Everyone who asks meanwhile waits for the same save. */
  function save(): Promise<boolean> {
    if (waiting.current === 0 && !saving.current) return Promise.resolve(true);
    saving.current ??= (async () => {
      try {
        while (waiting.current > 0) {
          const count = Math.min(50, waiting.current);
          waiting.current -= count;
          if (!(await addQuickCalls(count)).ok) return false;
        }
        return true;
      } catch {
        return false; // no connection
      } finally {
        waiting.current = 0;
        saving.current = null;
      }
    })();
    return saving.current;
  }

  function add() {
    setFailed(false);
    waiting.current += 1;
    startTransition(async () => {
      move(1);
      if (!(await save())) setFailed(true);
    });
  }

  function undo() {
    setFailed(false);
    startTransition(async () => {
      move(-1);
      try {
        const saved = await save();
        if (!saved || !(await undoQuickCall()).ok) setFailed(true);
      } catch {
        setFailed(true);
      }
    });
  }

  const complete = target > 0 && shown.done >= target;
  const Icon = complete ? CheckCircle2 : Circle;
  return (
    <div>
      <div className="flex items-center gap-2 text-sm">
        <Icon className={`size-4 shrink-0 ${complete ? "text-success" : "text-faint"}`} />
        <span className="min-w-0 flex-1 truncate text-fg-2">
          {label}
          {note && <span className="ml-1.5 text-[11px] text-subtle">· {note}</span>}
        </span>
        <span aria-live="polite" className={`shrink-0 font-semibold tabular-nums ${complete ? "text-success" : ""}`}>
          {shown.done} / {target}
        </span>
      </div>
      <div className="ml-6 mt-1 h-1.5 overflow-hidden rounded-full bg-raised">
        <div
          className={`h-full rounded-full transition-[width] ${complete ? "bg-success" : "bg-gradient-to-r from-accent to-brand-cyan"}`}
          style={{ width: `${target > 0 ? Math.min(100, (shown.done / target) * 100) : 0}%` }}
        />
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={add} className={`${buttonClass.primary} min-h-12 flex-1 touch-manipulation select-none text-base! active:scale-[0.98]`}>
          <PhoneCall className="size-5" />
          {t.game.callAdd}
        </button>
        {shown.quick > 0 && (
          <button type="button" onClick={undo} aria-label={t.game.callUndoLong} title={t.game.callUndoLong} className={`${buttonClass.secondary} min-h-12 touch-manipulation select-none`}>
            <Undo2 className="size-4" />
            {t.game.callUndo}
          </button>
        )}
      </div>
      {failed ? (
        <p role="alert" className="mt-2 text-xs text-danger">{t.game.callFailed}</p>
      ) : (
        <p className="mt-2 text-xs leading-snug text-muted">{t.game.callHint}</p>
      )}
    </div>
  );
}
