import type { ChatRecord, ChatType, Filters } from "@core/types";

/** A `Filters` with everything unset — the core exports no default. */
export function emptyFilters(): Filters {
  return {
    types: null,
    keyword: [],
    any: [],
    not: [],
    regex: null,
    ids: null,
    muted: null,
    archived: null,
    inactiveDays: null,
    members: null,
    scam: false,
    fake: false,
    banned: false,
    unavailable: false,
    unread: null,
    pinned: null,
    include: [],
    exclude: [],
    limit: null,
  };
}

export interface FilterChoice {
  key: string;
  label: string;
  apply(f: Filters): void;
}

export const GROUP_TYPES: ChatType[] = ["group", "supergroup", "gigagroup"];

/** Type chips are the single source for `Filters.types`; `groups` is the family. */
export const TYPE_CHOICES: { key: string; label: string; types: ChatType[] }[] = [
  { key: "groups", label: "Groups", types: GROUP_TYPES },
  { key: "channel", label: "Channels", types: ["channel"] },
  { key: "monoforum", label: "Monoforums", types: ["monoforum"] },
  { key: "community", label: "Communities", types: ["community"] },
];

/** Boolean flag chips (`--scam` etc.). */
export const FLAG_CHOICES: FilterChoice[] = [
  { key: "scam", label: "Scam", apply: (f) => void (f.scam = true) },
  { key: "fake", label: "Fake", apply: (f) => void (f.fake = true) },
  { key: "banned", label: "Banned", apply: (f) => void (f.banned = true) },
  { key: "unavailable", label: "Unavailable", apply: (f) => void (f.unavailable = true) },
];

/** Tri-state pairs: `true` / `false` / `null` (unset), mutually exclusive. */
export type PairKey = "muted" | "archived" | "unread" | "pinned";
export interface PairDef {
  key: PairKey;
  label: string;
  on: string;
  off: string;
}
export const PAIR_DEFS: PairDef[] = [
  { key: "muted", label: "Muted", on: "Muted", off: "Not muted" },
  { key: "archived", label: "Archived", on: "Archived", off: "Not archived" },
  { key: "unread", label: "Unread", on: "Unread", off: "Read" },
  { key: "pinned", label: "Pinned", on: "Pinned", off: "Not pinned" },
];

/** Legacy toggle list, kept for counts; pairs/types handled by their own state. */
export const FILTER_CHOICES: FilterChoice[] = [
  { key: "muted", label: "Muted", apply: (f) => void (f.muted = true) },
  { key: "unmuted", label: "Not muted", apply: (f) => void (f.muted = false) },
  { key: "archived", label: "Archived", apply: (f) => void (f.archived = true) },
  { key: "unarchived", label: "Not archived", apply: (f) => void (f.archived = false) },
  { key: "pinned", label: "Pinned", apply: (f) => void (f.pinned = true) },
  { key: "unpinned", label: "Not pinned", apply: (f) => void (f.pinned = false) },
  { key: "unread", label: "Unread", apply: (f) => void (f.unread = true) },
  { key: "read", label: "Read", apply: (f) => void (f.unread = false) },
  ...FLAG_CHOICES,
];

/** Comma-separated words, trimmed, empties dropped — same rule as the CLI. */
export function words(value: string): string[] {
  return value
    .split(",")
    .map((w) => w.trim())
    .filter((w) => w !== "");
}

export interface WebFilterState {
  types: string[];
  keyword: string;
  any: string;
  not: string;
  regex: string;
  pairs: Record<PairKey, boolean | null>;
  flags: string[];
  inactiveDays: string;
  membersMin: string;
  membersMax: string;
  limit: string;
}

export function emptyWebFilters(): WebFilterState {
  return {
    types: [],
    keyword: "",
    any: "",
    not: "",
    regex: "",
    pairs: { muted: null, archived: null, unread: null, pinned: null },
    flags: [],
    inactiveDays: "",
    membersMin: "",
    membersMax: "",
    limit: "",
  };
}

function whole(value: string): number | null {
  const t = value.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number.parseInt(t, 10);
  return Number.isSafeInteger(n) ? n : null;
}

/** All web controls into one core `Filters`. Pure. */
export function buildFiltersFrom(state: WebFilterState, exclude: number[] = []): Filters {
  const f = emptyFilters();
  if (state.types.length) {
    const types: ChatType[] = [];
    for (const c of TYPE_CHOICES) {
      if (state.types.includes(c.key)) {
        for (const t of c.types) if (!types.includes(t)) types.push(t);
      }
    }
    if (types.length) f.types = types;
  }
  f.keyword = words(state.keyword);
  f.any = words(state.any);
  f.not = words(state.not);
  const rx = state.regex.trim();
  if (rx) f.regex = state.regex;
  for (const def of PAIR_DEFS) {
    const v = state.pairs[def.key];
    if (v !== null) f[def.key] = v;
  }
  for (const c of FLAG_CHOICES) if (state.flags.includes(c.key)) c.apply(f);
  const inactive = whole(state.inactiveDays);
  if (inactive !== null) f.inactiveDays = inactive;
  const min = whole(state.membersMin);
  const max = whole(state.membersMax);
  if (min !== null || max !== null) {
    f.members = {
      min: min ?? 0,
      max: max ?? Number.MAX_SAFE_INTEGER,
    };
  }
  const limit = whole(state.limit);
  if (limit !== null && limit >= 1) f.limit = limit;
  f.exclude = exclude;
  return f;
}

/** Back-compat: legacy `active` keys (incl. `groups`) plus the keyword box. */
export function buildFilters(active: string[], keyword: string, exclude: number[]): Filters {
  const state = emptyWebFilters();
  state.keyword = keyword;
  state.types = TYPE_CHOICES.map((c) => c.key).filter((k) => active.includes(k));
  state.flags = FLAG_CHOICES.map((c) => c.key).filter((k) => active.includes(k));
  for (const def of PAIR_DEFS) {
    if (active.includes(def.key)) state.pairs[def.key] = true;
  }
  const off: Record<string, string> = {
    muted: "unmuted",
    archived: "unarchived",
    unread: "read",
    pinned: "unpinned",
  };
  for (const def of PAIR_DEFS) {
    if (active.includes(off[def.key] ?? "")) state.pairs[def.key] = false;
  }
  if (active.includes("inactive")) state.inactiveDays = "365";
  // keyword splits on commas here too: buildFiltersFrom does it.
  return buildFiltersFrom(state, exclude);
}

/** Users and bots have no dialog to leave; only chats do. */
export const LEAVEABLE: ReadonlySet<ChatType> = new Set([
  "group",
  "supergroup",
  "gigagroup",
  "channel",
  "monoforum",
  "community",
]);

export function canLeave(chat: ChatRecord): boolean {
  return LEAVEABLE.has(chat.type) && !chat.banned;
}
