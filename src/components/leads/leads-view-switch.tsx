"use client";

import { useState, type ReactNode } from "react";
import {
  LeadsKanban,
  LeadsViewToggle,
  type KanbanLead,
  type LeadsView,
} from "@/components/leads/leads-kanban";

/**
 * Wraps an existing (server-rendered) leads list/table with a List ↔ Board
 * toggle. In list view it renders `children` untouched; in board view it shows
 * the read-only Kanban grouped by status. Lets every role's leads page gain the
 * board view without duplicating its table markup.
 */
export function LeadsViewSwitch({
  boardLeads,
  children,
}: {
  boardLeads: KanbanLead[];
  children: ReactNode;
}) {
  const [view, setView] = useState<LeadsView>("list");

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <LeadsViewToggle view={view} onChange={setView} />
      </div>
      {view === "board" ? <LeadsKanban leads={boardLeads} /> : children}
    </div>
  );
}
