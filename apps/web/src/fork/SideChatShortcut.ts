import { msg, useMessages } from "gt-react";
import { useEffect, useEffectEvent } from "react";

import { stackedThreadToast, toastManager } from "../components/ui/toast";
import { isMacPlatform } from "../lib/utils";

/**
 * Cmd+; (Ctrl+; off macOS) starts a side chat, like the right panel's + → Side chat.
 * Hardcoded because the installed server rejects command IDs it doesn't know.
 */
export function useSideChatShortcut(input: {
  readonly enabled: boolean;
  readonly disabledReason: string | null;
  readonly open: (() => void) | undefined;
}) {
  const m = useMessages();
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const mac = isMacPlatform(navigator.platform);
    const mod = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
    if (!mod || event.altKey || event.shiftKey || event.code !== "Semicolon") return;
    if (event.defaultPrevented || event.isComposing) return;
    if (input.disabledReason === null && !input.open) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (input.disabledReason !== null) {
      toastManager.add(
        stackedThreadToast({
          type: "warning",
          title: m(msg("Side chat not started")),
          description: input.disabledReason,
        }),
      );
      return;
    }
    input.open?.();
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to window keydown for the side chat shortcut
  useEffect(() => {
    if (!input.enabled) return;
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [input.enabled]);
}
