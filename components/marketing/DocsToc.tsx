"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface TocItem {
  id: string;
  label: string;
}

interface DocsTocProps {
  toc: TocItem[];
  variant?: "desktop" | "mobile";
}

export function DocsToc({ toc, variant = "desktop" }: DocsTocProps) {
  const [activeId, setActiveId] = useState<string>(toc[0]?.id ?? "");

  useEffect(() => {
    if (toc.length === 0) return;

    const hashId = window.location.hash.slice(1);
    if (hashId && toc.some((item) => item.id === hashId)) {
      setActiveId(hashId);
    }

    const elements = toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          );
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-96px 0px -65% 0px",
        threshold: 0,
      },
    );

    for (const el of elements) {
      observer.observe(el);
    }

    const onScroll = () => {
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24
      ) {
        setActiveId(toc[toc.length - 1].id);
      }
    };

    const onHashChange = () => {
      const next = window.location.hash.slice(1);
      if (next && toc.some((item) => item.id === next)) {
        setActiveId(next);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onHashChange);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [toc]);

  if (variant === "mobile") {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-zinc-800/80 pt-2.5 text-[11px]">
        <span className="font-mono uppercase tracking-wider text-zinc-500">
          Jump:
        </span>
        {toc.map((item) => {
          const active = activeId === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={() => setActiveId(item.id)}
              className={cn(
                "transition-colors",
                active
                  ? "font-medium text-white"
                  : "text-zinc-400 hover:text-zinc-100",
              )}
            >
              {item.label}
            </a>
          );
        })}
      </div>
    );
  }

  return (
    <ul className="space-y-2 border-l border-zinc-800 pl-3 text-xs">
      {toc.map((item) => {
        const active = activeId === item.id;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={() => setActiveId(item.id)}
              aria-current={active ? "location" : undefined}
              className={cn(
                "block transition-colors",
                active
                  ? "-ml-3.25 border-l-2 border-white pl-2.75 font-medium text-white"
                  : "text-zinc-400 hover:text-zinc-100",
              )}
            >
              {item.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
