import { useEffect } from "react";

import { isElementOfAnyWindow, useOwnerWindow } from "../lib/ownerWindow";
import { isMacPlatform } from "../lib/utils";
import { isInsideKeybindingCapture } from "../shortcuts/dispatcher";

const ARROW_BY_KEY: Readonly<Record<string, string>> = { n: "ArrowDown", p: "ArrowUp" };

/** Focus is inside an open menu, or in a field that drives an open list of suggestions. */
const MENU_SELECTOR = [
  ...["command-dialog", "menu", "select", "combobox", "autocomplete", "popover"].map(
    (name) => `[data-slot="${name}-popup"]`,
  ),
  '[role="menu"]',
  '[role="listbox"]',
  '[role="combobox"][aria-expanded="true"]',
  '[aria-autocomplete="list"][aria-activedescendant]',
  'form:has([data-composer-stash-drawer="true"] [data-stash-restore])',
].join(",");

function onKeyDown(event: KeyboardEvent) {
  const arrow = ARROW_BY_KEY[event.key];
  if (!arrow || !event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (event.defaultPrevented || event.isComposing) return;
  const { target } = event;
  if (!isElementOfAnyWindow(target) || !target.closest(MENU_SELECTOR)) return;
  if (isInsideKeybindingCapture(target)) return;
  const unclaimed = target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: arrow,
      code: arrow,
      repeat: event.repeat,
      view: event.view,
      bubbles: true,
      cancelable: true,
      composed: true,
    }),
  );
  // With no menu to move, such as a text area in a popover, macOS still moves the caret.
  if (unclaimed) return;
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Ctrl+N and Ctrl+P move through menus on macOS, as in native apps. Each is replayed as an
 * arrow key, so every menu keeps its own navigation.
 */
export function MenuCtrlNP() {
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to window keydown for Ctrl+N/P in menus
  useEffect(() => {
    if (!isMacPlatform(navigator.platform)) return;
    view.addEventListener("keydown", onKeyDown, true);
    return () => view.removeEventListener("keydown", onKeyDown, true);
  }, [view]);
  return null;
}
