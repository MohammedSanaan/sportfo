"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

function ChatIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H9l-4 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="9.5" r="1" fill="currentColor" />
      <circle cx="12" cy="9.5" r="1" fill="currentColor" />
      <circle cx="15.5" cy="9.5" r="1" fill="currentColor" />
    </svg>
  );
}

interface CoachButtonProps {
  isOpen: boolean;
  onClick: () => void;
  label: string;
  name: string;
}

// The single persistent, global entry point to Coach -- bottom-right on
// every viewport. Kept quiet (white, icon only) so it never competes with
// a page's own primary action, and raised above the phone tab bar that the
// signed-in areas show below the lg breakpoint (see WorkspaceNav's
// BottomTabs). Hidden entirely while the panel is open -- CoachHeader
// already owns the close control.
export function CoachButton({ isOpen, onClick, label, name }: CoachButtonProps) {
  const pathname = usePathname();
  // In a conversation it would cover the Send button.
  if (isOpen || pathname.startsWith("/workspace/messages/")) return null;
  const hasTabBar = /^\/(dashboard|workspace|admin)(\/|$)/.test(pathname);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={name}
      aria-expanded={isOpen}
      aria-controls="coach-panel"
      className={cn(
        "fixed right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-border-strong bg-surface text-brand-700 shadow-md transition-[background-color,box-shadow] duration-150 hover:bg-brand-50 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:outline-none sm:right-6 print:hidden",
        hasTabBar
          ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6"
          : "bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-6",
      )}
    >
      <ChatIcon />
    </button>
  );
}
