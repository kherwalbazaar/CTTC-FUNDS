import type { AppView } from "@/components/Sidebar";

export interface CttcHistoryState {
  cttcView?: AppView | "member-details";
  cttcSelectedMemberId?: number;
  cttcMemberReturnView?: AppView;
  cttcDepth?: number;
  cttcOverlay?: string;
}

const navHistory = {
  depth: 0,
  sidebarOverlayPushed: false,
  preserveDialogsOnNextPop: false,
};

function getBaseHistoryState(): Record<string, unknown> {
  if (typeof window === "undefined") {
    return {};
  }
  const current = window.history.state;
  return current && typeof current === "object"
    ? (current as Record<string, unknown>)
    : {};
}

export function initCttcHistory(initialView: AppView = "dashboard"): void {
  if (typeof window === "undefined") {
    return;
  }
  window.history.replaceState(
    {
      ...getBaseHistoryState(),
      cttcView: initialView,
      cttcSelectedMemberId: 0,
      cttcMemberReturnView: initialView,
      cttcDepth: 0,
    },
    ""
  );
  navHistory.depth = 0;
  navHistory.sidebarOverlayPushed = false;
  navHistory.preserveDialogsOnNextPop = false;
}

export function syncCttcHistoryFromPopState(
  state: CttcHistoryState | null
): {
  nextView: AppView | "member-details";
  sidebarOpen: boolean;
  preserveDialogs: boolean;
} {
  if (state?.cttcOverlay === "sidebar") {
    navHistory.sidebarOverlayPushed = true;
  } else {
    navHistory.sidebarOverlayPushed = false;
  }

  const preserveDialogs = navHistory.preserveDialogsOnNextPop;
  navHistory.preserveDialogsOnNextPop = false;

  navHistory.depth =
    typeof state?.cttcDepth === "number" ? Math.max(0, state.cttcDepth) : 0;

  return {
    nextView: state?.cttcView ?? "dashboard",
    sidebarOpen: state?.cttcOverlay === "sidebar",
    preserveDialogs,
  };
}

export function commitCttcHistoryState(
  nextView: AppView | "member-details",
  nextSelectedMemberId: number,
  nextReturnView: AppView,
  replace = false
): void {
  if (typeof window === "undefined") {
    return;
  }
  const shouldReplace = replace || navHistory.sidebarOverlayPushed;
  navHistory.sidebarOverlayPushed = false;
  if (!shouldReplace) {
    navHistory.depth += 1;
  }
  const nextState = {
    ...getBaseHistoryState(),
    cttcView: nextView,
    cttcSelectedMemberId: nextSelectedMemberId,
    cttcMemberReturnView: nextReturnView,
    cttcDepth: navHistory.depth,
    cttcOverlay: undefined,
  };
  if (shouldReplace) {
    window.history.replaceState(nextState, "");
  } else {
    window.history.pushState(nextState, "");
  }
}

export function pushCttcSidebarOverlay(
  currentView: AppView | "member-details",
  selectedMemberId: number,
  memberReturnView: AppView
): void {
  if (typeof window === "undefined") {
    return;
  }
  navHistory.depth += 1;
  navHistory.sidebarOverlayPushed = true;
  window.history.pushState(
    {
      ...getBaseHistoryState(),
      cttcView: currentView,
      cttcSelectedMemberId: selectedMemberId,
      cttcMemberReturnView: memberReturnView,
      cttcDepth: navHistory.depth,
      cttcOverlay: "sidebar",
    },
    ""
  );
}

export function popCttcSidebarOverlay(preserveDialogs = false): boolean {
  if (!navHistory.sidebarOverlayPushed) {
    return false;
  }
  navHistory.sidebarOverlayPushed = false;
  navHistory.preserveDialogsOnNextPop = preserveDialogs;
  navHistory.depth = Math.max(0, navHistory.depth - 1);
  if (typeof window !== "undefined") {
    window.history.back();
  }
  return true;
}

export function hasCttcSidebarOverlay(): boolean {
  return navHistory.sidebarOverlayPushed;
}

export function stepCttcBack(): boolean {
  if (navHistory.depth <= 0) {
    return false;
  }
  navHistory.sidebarOverlayPushed = false;
  navHistory.depth = Math.max(0, navHistory.depth - 1);
  if (typeof window !== "undefined") {
    window.history.back();
  }
  return true;
}
