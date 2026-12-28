"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { applySportChanges, type SportChanges, type Sports } from "./catalog";

const SportsContext = createContext<Sports>(applySportChanges(null));

export function SportsProvider({ changes, children }: { changes: SportChanges | null; children: ReactNode }) {
  const sports = useMemo(() => applySportChanges(changes), [changes]);
  return <SportsContext value={sports}>{children}</SportsContext>;
}

/** The sports people can choose from, including administrators' edits. In Server Components use getSports(). */
export const useSports = () => useContext(SportsContext);
