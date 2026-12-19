import { useEffect, useEffectEvent } from "react";

import type { RightPanelTabsProps } from "../components/RightPanelTabs";
import { isElementOfAnyWindow } from "../lib/ownerWindow";

/**
 * Ctrl+PageUp / Ctrl+PageDown move to the previous / next right panel tab,
 * wrapping at the ends. Hardcoded because the installed server rejects command IDs it doesn't know.
 */
export function usePanelTabCycle(
  input: Pick<RightPanelTabsProps, "open" | "surfaces" | "activeSurfaceId" | "onActivate">,
  view: Window,
) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "PageUp" && event.key !== "PageDown") return;
    if (!event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.defaultPrevented || event.isComposing) return;
    const count = input.surfaces.length;
    if (count === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const current = input.surfaces.findIndex((surface) => surface.id === input.activeSurfaceId);
    const step = event.key === "PageDown" ? 1 : -1;
    const next = current < 0 ? 0 : (current + step + count) % count;
    const surface = input.surfaces[next];
    if (!surface || surface.id === input.activeSurfaceId) return;
    const restore = keepFocusOutsidePanel(view);
    input.onActivate(surface);
    view.setTimeout(restore, FOCUS_GUARD_MS);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes document keydown for the tab cycling shortcut while the panel is open
  useEffect(() => {
    if (input.open === false) return;
    view.document.addEventListener("keydown", onKeyDown, true);
    return () => view.document.removeEventListener("keydown", onKeyDown, true);
  }, [input.open, view]);
}

// Terminal and side chat tabs grab focus when activated, some only once they mount.
const FOCUS_GUARD_MS = 500;

/** While armed, sends focus that lands in the right panel back to where it was, caret included. */
function keepFocusOutsidePanel(view: Window): () => void {
  const doc = view.document;
  const origin = doc.activeElement;
  if (!isElementOfAnyWindow(origin) || !("focus" in origin) || origin.closest(PANEL_SELECTOR))
    return () => {};
  const focusable = origin as HTMLElement;
  const selection = view.getSelection();
  const range =
    selection && selection.rangeCount > 0 && origin.contains(selection.anchorNode)
      ? selection.getRangeAt(0).cloneRange()
      : null;
  const onFocusIn = (event: FocusEvent) => {
    if (!isElementOfAnyWindow(event.target) || !event.target.closest(PANEL_SELECTOR)) return;
    if (!focusable.isConnected) return;
    focusable.focus({ preventScroll: true });
    if (range) {
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  };
  doc.addEventListener("focusin", onFocusIn, true);
  return () => doc.removeEventListener("focusin", onFocusIn, true);
}

const PANEL_SELECTOR = '[data-workspace-area="panel"]';
