import { useCallback, useEffect, useRef, useState } from "react";
import { TapQueue } from "@/lib/tap-queue";

// One queue per verified Telegram identity across all game routes.
const queues = new Map<number, TapQueue>();

export function useTapProgress({ userId, send, onSaved, onError }: {
  userId: number;
  send: (batch: { id: string; count: number }) => Promise<unknown>;
  onSaved: () => Promise<unknown>;
  onError: (error: Error) => void;
}) {
  const [pending, setPending] = useState(0);
  const queue = useRef<TapQueue | null>(null);
  const scheduleRef = useRef<() => void>(() => undefined);
  const callbacks = useRef({ send, onSaved, onError });
  useEffect(() => { callbacks.current = { send, onSaved, onError }; });

  useEffect(() => {
    if (!userId) return;
    let saved = queues.get(userId);
    if (!saved) {
      saved = new TapQueue({
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, value) => window.localStorage.setItem(key, value),
      }, `gamelevel:pending-taps:${userId}`);
      queues.set(userId, saved);
    }
    const current = saved;
    queue.current = current;
    let mounted = true;
    let timer: number | undefined;
    setPending(current.pending);

    const flush = async () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
      if (!current.pending) return;
      try {
        await current.flush((batch) => callbacks.current.send(batch));
        await callbacks.current.onSaved();
        if (mounted) setPending(current.pending);
      } catch (cause) {
        const error = cause instanceof Error ? cause : new Error("Network request failed");
        console.error("GameLevel tap save failed", error);
        if (mounted) callbacks.current.onError(error);
      }
    };
    const schedule = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => void flush(), 1500);
    };
    scheduleRef.current = schedule;
    const hidden = () => { if (document.visibilityState === "hidden") void flush(); };
    const closing = () => { void flush(); };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", closing);
    if (current.pending) schedule();

    return () => {
      mounted = false;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", closing);
      scheduleRef.current = () => undefined;
      void flush();
      queue.current = null;
    };
  }, [userId]);

  const add = useCallback(() => {
    const current = queue.current;
    if (!current?.add()) return false;
    setPending(current.pending);
    scheduleRef.current();
    return true;
  }, []);
  return { pending, add };
}
