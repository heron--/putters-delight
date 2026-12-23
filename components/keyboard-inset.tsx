"use client";

import { useEffect } from "react";

/**
 * iOS lays the on-screen keyboard over the page without resizing it, so anything pinned to the
 * bottom ends up underneath. Publish the covered height as --keyboard so CSS can lift clear of it.
 * Android resizes the page itself (see `interactiveWidget` in the layout), which leaves this at 0.
 */
export function KeyboardInset() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const root = document.documentElement;
    const measure = () => {
      const covered = root.clientHeight - view.height - view.offsetTop;
      // Small gaps are browser toolbars, and a pinch-zoomed page isn't a keyboard.
      const open = view.scale < 1.05 && root.clientHeight - view.height > 120;
      root.toggleAttribute("data-keyboard", open);
      root.style.setProperty("--keyboard", open ? `${Math.max(0, covered)}px` : "0px");
      root.style.setProperty("--visible", open ? `${view.height}px` : "100dvh");
    };
    measure();
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, []);
  return null;
}
