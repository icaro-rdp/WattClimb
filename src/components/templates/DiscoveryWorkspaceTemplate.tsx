import * as React from "react";
import { cn } from "@/lib/utils";

export interface DiscoveryWorkspaceTemplateProps {
  sidebar: React.ReactNode;
  map: React.ReactNode;
  dock: React.ReactNode;
  banner?: React.ReactNode;
  className?: string;
}

export function DiscoveryWorkspaceTemplate({
  sidebar,
  map,
  dock,
  banner,
  className,
}: DiscoveryWorkspaceTemplateProps) {
  return (
    <div
      className={cn(
        "relative flex h-screen w-screen overflow-hidden bg-background text-foreground",
        className
      )}
    >
      {/* Left discovery sidebar (420-460 px desktop split pane) */}
      <div className="relative z-20 h-full w-[440px] min-w-[420px] max-w-[460px] shrink-0">
        {sidebar}
      </div>

      {/* Right full-bleed map canvas + floating overlays */}
      <main className="relative h-full min-w-0 flex-1 overflow-hidden">
        {map}

        {banner ? (
          <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex justify-center px-4">
            {banner}
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-9 z-30 flex justify-center px-4">
          {dock}
        </div>
      </main>
    </div>
  );
}
