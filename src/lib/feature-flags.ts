import { prisma } from "@/lib/prisma";

/**
 * Feature-flag registry + server-side read API.
 *
 * A flag EXISTS only if it is listed in `FEATURE_FLAGS` below — the code is the
 * source of truth for which flags exist and what they mean. The `feature_flags`
 * table stores only each flag's on/off state. To add a flag:
 *   1. add an entry here (key + label + description + default), and
 *   2. gate the feature with `await isFeatureEnabled("<key>")`.
 *
 * Reads fail OPEN to the registry default if the table is missing or the query
 * errors, so a flag read can never break a page.
 */

export type FeatureFlagKey =
  | "agency_self_registration"
  | "college_self_registration";

export interface FeatureFlagDef {
  key: FeatureFlagKey;
  label: string;
  description: string;
  defaultEnabled: boolean;
}

export const FEATURE_FLAGS: FeatureFlagDef[] = [
  {
    key: "agency_self_registration",
    label: "Agency self-registration",
    description:
      "Lets new agencies register themselves from the public /agency/register page. When off, that page shows a “registration closed” notice instead of the form.",
    defaultEnabled: true,
  },
  {
    key: "college_self_registration",
    label: "College self-registration",
    description:
      "Lets new colleges register themselves from the public /college/register page. When off, that page shows a “registration closed” notice instead of the form.",
    defaultEnabled: true,
  },
];

const DEFAULTS: Record<string, boolean> = Object.fromEntries(
  FEATURE_FLAGS.map((f) => [f.key, f.defaultEnabled])
);

/**
 * Read a single flag's effective state. Returns the stored value when present,
 * otherwise the registry default. Fails OPEN to the default on any error (e.g.
 * the table not created yet) so a flag read never breaks a page.
 */
export async function isFeatureEnabled(key: FeatureFlagKey): Promise<boolean> {
  const fallback = DEFAULTS[key] ?? false;
  try {
    const row = await prisma.featureFlag.findUnique({
      where: { key },
      select: { enabled: true },
    });
    return row?.enabled ?? fallback;
  } catch {
    return fallback;
  }
}

export type FeatureFlagState = FeatureFlagDef & {
  enabled: boolean;
  updatedAt: Date | null;
  updatedBy: string | null;
};

/**
 * Every known flag merged with its stored state, for the admin surface.
 * `tableReady` is false when the `feature_flags` table doesn't exist yet.
 */
export async function getFeatureFlagStates(): Promise<{
  states: FeatureFlagState[];
  tableReady: boolean;
}> {
  let rows: { key: string; enabled: boolean; updatedAt: Date; updatedBy: string | null }[] = [];
  let tableReady = true;
  try {
    rows = await prisma.featureFlag.findMany({
      select: { key: true, enabled: true, updatedAt: true, updatedBy: true },
    });
  } catch {
    tableReady = false;
  }

  const byKey = new Map(rows.map((r) => [r.key, r]));
  const states = FEATURE_FLAGS.map((f) => {
    const row = byKey.get(f.key);
    return {
      ...f,
      enabled: row?.enabled ?? f.defaultEnabled,
      updatedAt: row?.updatedAt ?? null,
      updatedBy: row?.updatedBy ?? null,
    };
  });

  return { states, tableReady };
}
