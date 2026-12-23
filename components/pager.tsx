"use client";

import { useEffect, useRef } from "react";

/** Swipeable pages. Only the current page and its neighbours are rendered. */
export function Pager({ index, count, onChange, pageKey, children }: {
  index: number; count: number; onChange: (i: number) => void; pageKey: (i: number) => string; children: (i: number) => React.ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; at: number; dx: number; live: boolean } | null>(null);
  const swallowClick = useRef(false);
  const previous = useRef(index);

  const place = (dx: number, animate: boolean) => {
    const el = track.current!;
    el.style.transition = animate ? "" : "none";
    el.style.transform = `translate3d(calc(${-index * 100}% + ${dx}px), 0, 0)`;
  };

  useEffect(() => {
    // Neighbours slide. Longer jumps have nothing rendered in between, so they cut.
    place(0, Math.abs(previous.current - index) <= 1);
    previous.current = index;
  });

  const end = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.live) return;
    swallowClick.current = true;
    setTimeout(() => (swallowClick.current = false), 50);
    const width = track.current!.clientWidth;
    const speed = d.dx / Math.max(1, e.timeStamp - d.at);
    const far = Math.abs(d.dx) > width * 0.3 || (Math.abs(speed) > 0.35 && Math.abs(d.dx) > 24);
    const next = index - Math.sign(d.dx);
    if (!cancelled && far && next >= 0 && next < count) onChange(next);
    else place(0, true);
  };

  return (
    <div
      className="pager"
      onPointerDown={(e) => {
        if (e.button === 0 && !drag.current) drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, live: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        d.dx = e.clientX - d.x;
        if (!d.live) {
          const dy = Math.abs(e.clientY - d.y);
          if (dy > 12 && dy > Math.abs(d.dx)) return void (drag.current = null);
          if (Math.abs(d.dx) < 10) return;
          d.live = true;
          e.currentTarget.setPointerCapture(d.id);
        }
        const stuck = (index === 0 && d.dx > 0) || (index === count - 1 && d.dx < 0);
        place(stuck ? d.dx * 0.25 : d.dx, false);
      }}
      onPointerUp={(e) => end(e)}
      onPointerCancel={(e) => end(e, true)}
      onClickCapture={(e) => {
        if (swallowClick.current) { e.stopPropagation(); e.preventDefault(); }
      }}
    >
      <div className="pager-track" ref={track}>
        {[index - 1, index, index + 1].filter((i) => i >= 0 && i < count).map((i) => (
          <div key={pageKey(i)} className="pager-page" inert={i !== index}
            style={{ left: `${i * 100}%`, position: i === index ? "relative" : "absolute" }}>
            {children(i)}
          </div>
        ))}
      </div>
    </div>
  );
}
