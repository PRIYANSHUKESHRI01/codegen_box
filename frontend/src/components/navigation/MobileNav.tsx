"use client";

import { Menu, Search } from "lucide-react";
import { ThemeSwitch } from "./ThemeSwitch";

interface MobileNavProps {
  onToggleMenu: () => void;
  onOpenSearch?: () => void;
}

export function MobileNav({ onToggleMenu, onOpenSearch }: MobileNavProps) {
  return (
    <div className="flex xl:hidden items-center gap-2">
      {onOpenSearch && (
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Global search and certificate verification"
          className="w-10 h-10 rounded-control bg-surface border border-border-subtle text-secondary hover:text-primary transition-colors focus-visible:ring-2 focus-visible:ring-accent-primary flex items-center justify-center touch-manipulation active:scale-95 shrink-0"
        >
          <Search className="w-4 h-4" />
        </button>
      )}
      <ThemeSwitch className="h-10 w-10" />
      <button
        type="button"
        onClick={onToggleMenu}
        aria-label="Toggle navigation menu"
        className="w-10 h-10 rounded-control bg-surface border border-border-subtle text-secondary hover:text-primary transition-colors focus-visible:ring-2 focus-visible:ring-accent-primary flex items-center justify-center touch-manipulation active:scale-95 shrink-0"
      >
        <Menu className="w-5 h-5" />
      </button>
    </div>
  );
}
