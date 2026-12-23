"use client";

import { useEffect, useRef } from "react";

/**
 * Scroll container that starts pinned to the bottom (latest message), like
 * WhatsApp. Scroll up to read earlier conversation.
 */
export function ChatScroll({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
