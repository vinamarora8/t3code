import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { filterSearchableThreads } from "@t3tools/client-runtime/state/thread-search";
import { resolveEnvironmentMachineKind, type ScopedThreadRef } from "@t3tools/contracts";
import { useNavigate, useParams } from "@tanstack/react-router";
import { T } from "gt-react";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { createPortal } from "react-dom";

import { isCommandPaletteOpen } from "../commandPaletteBus";
import { EnvironmentMachineIcon } from "../components/EnvironmentMachineIcon";
import { ProjectFavicon } from "../components/ProjectFavicon";
import { ThreadRowLeadingStatus } from "../components/ThreadStatusIndicators";
import { usePortalContainer } from "../components/ui/portal-container";
import { cn, isMacPlatform } from "../lib/utils";
import { blockConfirmationShortcut } from "../shortcuts/dispatcher";
import { useProjects, useVisibleThreadShells } from "../state/entities";
import { useEnvironments } from "../state/environments";
import { buildThreadRouteParams, resolveThreadRouteRef } from "../threadRoutes";
import type { SidebarThreadSummary } from "../types";

const SWITCHER_LIMIT = 10;

type SwitcherState = {
  readonly threads: ReadonlyArray<SidebarThreadSummary>;
  readonly highlighted: number;
};

function isThread(thread: SidebarThreadSummary, ref: ScopedThreadRef | null) {
  return ref !== null && thread.environmentId === ref.environmentId && thread.id === ref.threadId;
}

/** The open thread first, then the rest by when they were last opened. */
function recentThreads(
  threads: ReadonlyArray<SidebarThreadSummary>,
  active: ScopedThreadRef | null,
): ReadonlyArray<SidebarThreadSummary> {
  const listed = filterSearchableThreads(threads);
  const current = listed.find((thread) => isThread(thread, active));
  const others = listed
    .filter((thread) => !isThread(thread, active) && thread.opens != null)
    .toSorted((left, right) => (right.opens?.openedAt ?? 0) - (left.opens?.openedAt ?? 0));
  return [...(current ? [current] : []), ...others].slice(0, SWITCHER_LIMIT);
}

function wrapIndex(index: number, length: number) {
  return ((index % length) + length) % length;
}

/**
 * Ctrl+Tab switcher over recently opened threads. Holding Ctrl keeps it open; Tab and
 * Shift+Tab (or N and P on macOS) move the highlight, releasing Ctrl opens it, and Escape cancels.
 */
export function ThreadSwitcher() {
  const threads = useVisibleThreadShells();
  const projects = useProjects();
  const { environments } = useEnvironments();
  const navigate = useNavigate();
  const activeRef = resolveThreadRouteRef(useParams({ strict: false }));
  const portalContainer = usePortalContainer();
  const titleId = useId();
  const [switcher, setSwitcher] = useState<SwitcherState | null>(null);

  const open = (index: number) => {
    const target = switcher?.threads[index];
    setSwitcher(null);
    if (!target || isThread(target, activeRef)) return;
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(target.environmentId, target.id)),
    });
  };

  const moveHighlight = (current: SwitcherState, step: number) =>
    setSwitcher({
      ...current,
      highlighted: wrapIndex(current.highlighted + step, current.threads.length),
    });

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (switcher && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setSwitcher(null);
      return;
    }
    if (!event.ctrlKey || event.metaKey || event.altKey) return;
    if (
      switcher &&
      !event.shiftKey &&
      (event.key === "n" || event.key === "p") &&
      isMacPlatform(navigator.platform)
    ) {
      event.preventDefault();
      event.stopPropagation();
      moveHighlight(switcher, event.key === "n" ? 1 : -1);
      return;
    }
    if (event.key !== "Tab") return;
    if (event.defaultPrevented || isCommandPaletteOpen() || blockConfirmationShortcut(event))
      return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? -1 : 1;
    if (switcher) {
      moveHighlight(switcher, step);
      return;
    }
    const recent = recentThreads(threads, activeRef);
    const hasCurrent = recent.some((thread) => isThread(thread, activeRef));
    if (recent.length < (hasCurrent ? 2 : 1)) return;
    const first = hasCurrent ? 1 : 0;
    setSwitcher({ threads: recent, highlighted: step > 0 ? first : recent.length - 1 });
  });

  const onKeyUp = useEffectEvent((event: KeyboardEvent) => {
    if (switcher && event.key === "Control") open(switcher.highlighted);
  });

  // Leaving the window mid-gesture swallows the Ctrl release, so cancel instead of opening.
  const onBlur = useEffectEvent(() => setSwitcher(null));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to window key and blur events for the Ctrl+Tab thread switcher
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => onKeyDown(event);
    const keyup = (event: KeyboardEvent) => onKeyUp(event);
    const blur = () => onBlur();
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("keyup", keyup, true);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("keyup", keyup, true);
      window.removeEventListener("blur", blur);
    };
  }, []);

  if (!switcher) return null;
  const projectByKey = new Map(
    projects.map((project) => [`${project.environmentId}:${project.id}`, project]),
  );
  const environmentById = new Map(
    environments.map((environment) => [environment.environmentId, environment]),
  );
  return createPortal(
    <div className="dropdown-glass fixed inset-x-0 top-[18vh] z-50 mx-auto flex w-[min(42rem,calc(100vw-2rem))] flex-col gap-0.5 rounded-2xl p-1.5 shadow-2xl">
      <div id={titleId} className="px-2.5 py-1.5 font-medium text-muted-foreground text-xs">
        <T>Recent threads</T>
      </div>
      <div role="listbox" aria-labelledby={titleId} className="flex flex-col gap-0.5">
        {switcher.threads.map((thread, index) => {
          const project = projectByKey.get(`${thread.environmentId}:${thread.projectId}`);
          const environment = environmentById.get(thread.environmentId);
          return (
            <div
              key={`${thread.environmentId}:${thread.id}`}
              role="option"
              aria-selected={index === switcher.highlighted}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm",
                index === switcher.highlighted &&
                  "bg-(--contrast-command-highlight) text-foreground",
              )}
              onMouseDown={(event) => {
                event.preventDefault();
                open(index);
              }}
            >
              <span className="flex w-28 shrink-0 items-center gap-1.5 text-muted-foreground text-xs">
                {project ? (
                  <>
                    <ProjectFavicon project={project} className="size-3.5 shrink-0" />
                    <span className="min-w-0 truncate">{project.title}</span>
                  </>
                ) : null}
              </span>
              <ThreadRowLeadingStatus thread={thread} />
              <span className="min-w-0 flex-1 truncate">{thread.title}</span>
              {environment ? (
                <span className="flex max-w-1/3 shrink-0 items-center justify-end gap-1 text-muted-foreground text-xs">
                  <EnvironmentMachineIcon
                    kind={resolveEnvironmentMachineKind(environment.serverConfig)}
                    className="size-3 shrink-0"
                  />
                  <span className="min-w-0 truncate">{environment.label}</span>
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>,
    portalContainer ?? document.body,
  );
}
