import { useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* focus, keyboard, scroll and on-screen keyboard handling of an open dialog */
export const useDialog = (isOpen: boolean, onClose: () => void) => {
  const backdrop = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const overlay = backdrop.current;
    const dialog = content.current;
    const scroller = body.current;
    if (!isOpen || !overlay || !dialog || !scroller) return;

    const opener = document.activeElement as HTMLElement | null;
    dialog.focus({ preventScroll: true });

    /* capture on window and stop there, so a drawer underneath stays open */
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key !== "Tab") return;
      e.stopPropagation();

      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE)
      ).filter((item) => item.getClientRects().length > 0);
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = active === dialog || !dialog.contains(active);

      if (e.shiftKey && (outside || active === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (!dialog.contains(active) || active === last)) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", handleKey, true);

    const root = document.documentElement;
    const previous = [root.style.overflow, document.body.style.overflow];
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    /* iOS scrolls the page behind despite overflow: hidden */
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT") return;
      const scrollable = scroller.scrollHeight > scroller.clientHeight;
      if (!scrollable || !scroller.contains(target)) e.preventDefault();
    };
    overlay.addEventListener("touchmove", handleTouchMove, { passive: false });

    /* the on-screen keyboard shrinks only the visual viewport, follow it */
    const viewport = window.visualViewport;
    const fitViewport = () => {
      if (!viewport) return;
      /* leave the layout alone while the user is pinch zooming */
      if (Math.abs(viewport.scale - 1) > 0.01) {
        overlay.style.removeProperty("--vv-height");
        overlay.style.removeProperty("--vv-top");
        return;
      }
      overlay.style.setProperty("--vv-height", `${viewport.height}px`);
      overlay.style.setProperty("--vv-top", `${viewport.offsetTop}px`);

      const active = document.activeElement;
      if (active instanceof HTMLInputElement && dialog.contains(active)) {
        active.scrollIntoView({ block: "nearest" });
      }
    };
    fitViewport();
    viewport?.addEventListener("resize", fitViewport);
    viewport?.addEventListener("scroll", fitViewport);

    return () => {
      window.removeEventListener("keydown", handleKey, true);
      overlay.removeEventListener("touchmove", handleTouchMove);
      viewport?.removeEventListener("resize", fitViewport);
      viewport?.removeEventListener("scroll", fitViewport);
      [root.style.overflow, document.body.style.overflow] = previous;
      opener?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return { backdrop, content, body };
};
