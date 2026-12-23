import { createContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
type Count = { room: string; channel: string; amount: number; latest: string };
export const Counts = createContext<Count[]>([]);
export const total = (items: Count[]) =>
  items.reduce((sum, x) => sum + x.amount, 0);
export function useUnread(uid?: string) {
  const [snapshot, set] = useState<{
    uid: string;
    items: Count[];
    notice: boolean;
  }>();
  useEffect(() => {
    if (!uid) return;
    let live = true,
      sequence = 0;
    let hide: ReturnType<typeof setTimeout>;
    let pending = false, again = false;
    const refresh = () => {
      if (!live) return;
      if (pending) { again = true; return; }
      if (document.hidden) return;
      pending = true;
      const token = ++sequence;
      void Promise.resolve(supabase
        .rpc("alter_chat_api", { task: "unread", options: {} }))
        .then(({ data, error }) => {
          if (!live || token !== sequence || error || !Array.isArray(data))
            return;
          set((old) => ({
            uid,
            items: data,
            notice:
              old?.uid === uid &&
              data.some(
                (x) =>
                  BigInt(x.latest) >
                  BigInt(
                    old.items.find(
                      (y) => y.room === x.room && y.channel === x.channel,
                    )?.latest ?? 0,
                  ),
              ),
          }));
          clearTimeout(hide);
          hide = setTimeout(
            () => set((old) => (old?.notice ? { ...old, notice: false } : old)),
            5000,
          );
        }).catch(() => { /* Keep the last count during a network interruption. */ })
        .finally(() => {
          pending = false;
          if (again) { again = false; refresh(); }
        });
    };
    refresh();
    const timer = setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("alter-refresh-unread", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("alter-read", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("alter-refresh-unread", refresh);
      clearTimeout(hide);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("alter-read", refresh);
    };
  }, [uid]);
  return snapshot && snapshot.uid === uid
    ? snapshot
    : { items: [], notice: false };
}
