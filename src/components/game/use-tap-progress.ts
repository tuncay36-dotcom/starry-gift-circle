import { useCallback, useEffect, useRef, useState } from "react";
import { TapQueue } from "@/lib/tap-queue";

// Shared across game pages so navigation cannot start competing save loops.
const queues = new Map<number, TapQueue>();

export function useTapProgress({ userId, send, onSaved, onError }: {
  userId: number;
  send: (batch: { id: string; count: number }) => Promise<unknown>;
  onSaved: () => Promise<unknown>;
  onError: () => void;
}) {
  const [pending, setPending] = useState(0);
  const queue = useRef<TapQueue | null>(null);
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
    setPending(current.pending);
    const flush = async () => {
      if (!current.pending) return;
      try {
        await current.flush((batch) => callbacks.current.send(batch));
        await callbacks.current.onSaved();
        if (mounted) setPending(current.pending);
      } catch { if (mounted) callbacks.current.onError(); }
    };
    const hidden = () => { if (document.visibilityState === "hidden") void flush(); };
    const closing = () => { void flush(); };
    const timer = window.setInterval(() => void flush(), 3000);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", closing);
    void flush();
    return () => {
      mounted = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", closing);
      void flush();
      queue.current = null;
    };
  }, [userId]);

  const add = useCallback(() => {
    const current = queue.current;
    if (!current?.add()) return false;
    setPending(current.pending);
    return true;
  }, []);
  return { pending, add };
}