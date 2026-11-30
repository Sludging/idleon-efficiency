"use client";

import { useEffect } from "react";
import { useUserPreferencesStore } from "../../lib/providers/userPreferencesStoreProvider";

/**
 * Client component that marks changelogs as seen when the page is visited
 */
export default function ChangelogTracker() {
  const hydrated = useUserPreferencesStore((state) => state.hydrated);
  const markChangelogsSeen = useUserPreferencesStore((state) => state.markChangelogsSeen);

  useEffect(() => {
    if (!hydrated) return;
    // Mark all changelogs as seen after persisted preferences hydrate.
    markChangelogsSeen();
  }, [hydrated, markChangelogsSeen]);

  // This component doesn't render anything
  return null;
}