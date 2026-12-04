"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function AutoRefresh({ intervalSeconds = 15 }: { intervalSeconds?: number }) {
  const router = useRouter();
  const [secondsLeft, setSecondsLeft] = useState(intervalSeconds);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const onVisibilityChange = () => {
      const visible = document.visibilityState === "visible";
      setIsVisible(visible);
      if (visible) {
        router.refresh();
        setSecondsLeft(intervalSeconds);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          router.refresh();
          return intervalSeconds;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalSeconds, router]);

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-950/80 px-3.5 py-1.5 text-xs font-medium text-teal-200">
      <span
        className={`h-2 w-2 rounded-full ${
          isVisible ? "animate-pulse bg-teal-400" : "bg-slate-500"
        }`}
      />
      <span className="font-mono tabular-nums">
        {isVisible ? `Live • Updating in ${secondsLeft}s` : "Paused (tab hidden)"}
      </span>
    </div>
  );
}