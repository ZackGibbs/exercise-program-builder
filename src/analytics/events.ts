import { isEnabled } from "../config/flags.ts";

/**
 * Privacy-friendly analytics, MONETIZATION.md hook 3.
 *
 * In v1 there is no sink: events are recorded in memory for debugging and go
 * nowhere. No cookie is set, no third party is loaded, and props that look like
 * personal data are dropped before an event is recorded, so an address cannot
 * leak through even by mistake.
 */
export type EventName =
  | "program_created"
  | "template_loaded"
  | "exercise_swapped"
  | "gap_fixed"
  | "program_copied"
  | "program_shared"
  | "email_captured"
  | "outbound_link_clicked";

export const EVENT_NAMES: EventName[] = [
  "program_created",
  "template_loaded",
  "exercise_swapped",
  "gap_fixed",
  "program_copied",
  "program_shared",
  "email_captured",
  "outbound_link_clicked",
];

export type EventProps = Record<string, string | number | boolean>;

export interface AnalyticsEvent {
  name: EventName;
  props: EventProps;
}

/** Any prop whose key contains one of these is dropped, whatever its value. */
const PERSONAL = ["email", "name", "address", "phone", "user", "id"];

const BUFFER_LIMIT = 50;

let sink: ((event: AnalyticsEvent) => void) | null = null;
let buffer: AnalyticsEvent[] = [];

function isPersonal(key: string): boolean {
  const lower = key.toLowerCase();
  return PERSONAL.some((word) => lower.includes(word));
}

function clean(props: EventProps | undefined): EventProps {
  const out: EventProps = {};
  for (const [key, value] of Object.entries(props ?? {})) {
    if (isPersonal(key)) continue;
    const type = typeof value;
    if (type !== "string" && type !== "number" && type !== "boolean") continue;
    out[key] = value;
  }
  return out;
}

export function track(name: EventName, props?: EventProps): void {
  if (!isEnabled("analytics")) return;
  const event: AnalyticsEvent = { name, props: clean(props) };
  buffer.push(event);
  if (buffer.length > BUFFER_LIMIT) buffer = buffer.slice(-BUFFER_LIMIT);
  try {
    sink?.(event);
  } catch {
    // Analytics must never break the page.
  }
}

export function setSink(next: ((event: AnalyticsEvent) => void) | null): void {
  sink = next;
}

export function recentEvents(): AnalyticsEvent[] {
  return buffer.map((event) => ({ ...event, props: { ...event.props } }));
}

export function clearEvents(): void {
  buffer = [];
}
