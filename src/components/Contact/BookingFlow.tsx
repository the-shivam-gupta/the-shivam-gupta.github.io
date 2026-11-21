"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { site } from "@/data/site";
import { cx } from "@/lib/utils";
import styles from "./BookingFlow.module.scss";

// Custom booking UI backed by Cal.com's public API v2:
// - availability: GET /v2/slots (live, no API key needed)
// - booking:      POST /v2/bookings (Cal.com sends the confirmation +
//                 Cal Video link exactly as a booking made on cal.com)

const API = "https://api.cal.com/v2";
const MONTHS_AHEAD = 3;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Step = "pick" | "form" | "done";

interface Confirmed {
  start: string;
  email: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);

export function BookingFlow({ open }: { open: boolean }) {
  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const today = useMemo(() => new Date(), []);
  const firstMonth = useMemo(() => startOfMonth(today), [today]);

  const [month, setMonth] = useState(firstMonth);
  const [slots, setSlots] = useState<Record<string, Record<string, string[]>>>({}); // monthKey -> day -> ISO[]
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [use24h, setUse24h] = useState(false);
  const [step, setStep] = useState<Step>("pick");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Confirmed | null>(null);

  const monthKey = ymd(month).slice(0, 7);
  const monthSlots = slots[monthKey];

  // Fetch the visible month's real availability (cached per month).
  const loadMonth = useCallback(
    async (m: Date, force = false) => {
      const key = ymd(m).slice(0, 7);
      if (!force && slots[key]) return;
      setLoading(true);
      setLoadError(false);
      const from = m < today ? today : m;
      const to = new Date(m.getFullYear(), m.getMonth() + 1, 0);
      try {
        const res = await fetch(
          `${API}/slots?eventTypeId=${site.booking.eventTypeId}&start=${ymd(from)}&end=${ymd(to)}&timeZone=${encodeURIComponent(timeZone)}`,
          { headers: { "cal-api-version": "2024-09-04" } },
        );
        if (!res.ok) throw new Error(String(res.status));
        const json = (await res.json()) as { data?: Record<string, { start: string }[]> };
        const byDay: Record<string, string[]> = {};
        Object.entries(json.data ?? {}).forEach(([d, list]) => {
          byDay[d] = list.map((s) => s.start);
        });
        setSlots((prev) => ({ ...prev, [key]: byDay }));
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    },
    [slots, today, timeZone],
  );

  useEffect(() => {
    if (!open) return;
    // Deferred so the fetch kicks off outside the effect's render pass.
    const t = window.setTimeout(() => loadMonth(month), 0);
    return () => window.clearTimeout(t);
  }, [open, month, loadMonth]);

  // Re-opening after a finished booking starts fresh.
  useEffect(() => {
    if (!open || step !== "done") return;
    const t = window.setTimeout(() => {
      setStep("pick");
      setSlot(null);
      setConfirmed(null);
      setNotes("");
      setSlots({});
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-select the first available day of the visible month.
  const availableDays = useMemo(
    () => Object.keys(monthSlots ?? {}).filter((d) => (monthSlots?.[d]?.length ?? 0) > 0).sort(),
    [monthSlots],
  );
  const activeDay = day && monthSlots?.[day]?.length ? day : (availableDays[0] ?? null);

  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: !use24h });
  const fmtDayLong = (iso: string) =>
    new Date(iso).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
  const fmtDayShort = (d: string) =>
    new Date(`${d}T00:00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });

  // Month grid cells (null = leading blank).
  const cells = useMemo(() => {
    const first = month.getDay();
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [
      ...Array.from({ length: first }, () => null),
      ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
    ];
  }, [month]);

  const canPrev = month > firstMonth;
  const canNext = month < addMonths(firstMonth, MONTHS_AHEAD);

  const pickSlot = (iso: string) => {
    setSlot(iso);
    setSubmitError(null);
    setStep("form");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slot) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`${API}/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "cal-api-version": "2024-08-13" },
        body: JSON.stringify({
          start: new Date(slot).toISOString(),
          eventTypeId: site.booking.eventTypeId,
          attendee: { name: name.trim(), email: email.trim(), timeZone, language: "en" },
          ...(notes.trim() ? { bookingFieldsResponses: { notes: notes.trim() } } : {}),
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { status?: string; data?: { start?: string }; error?: { message?: string } }
        | null;
      if (!res.ok || json?.status !== "success") {
        throw new Error(json?.error?.message || "The booking couldn't be completed.");
      }
      setConfirmed({ start: json.data?.start ?? slot, email: email.trim() });
      setStep("done");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setSubmitError(
        /no longer available|already|taken|conflict/i.test(msg)
          ? "That time was just taken - please pick another slot."
          : "Something went wrong while booking. Please try again, or book on Cal.com.",
      );
      loadMonth(month, true); // refresh availability
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------- Done ----------------
  if (step === "done" && confirmed) {
    return (
      <div className={styles.done}>
        <span className={styles.doneIcon} aria-hidden="true">
          <Check size={22} strokeWidth={1.75} />
        </span>
        <h3 className={styles.doneTitle}>You&apos;re booked.</h3>
        <p className={styles.doneWhen}>
          {fmtDayLong(confirmed.start)} · {fmtTime(confirmed.start)}
        </p>
        <p className={styles.doneText}>
          A confirmation with the Cal Video link is on its way to{" "}
          <strong>{confirmed.email}</strong>. Talk soon!
        </p>
      </div>
    );
  }

  // ---------------- Form ----------------
  if (step === "form" && slot) {
    return (
      <form className={styles.form} onSubmit={submit}>
        <button type="button" className={styles.back} onClick={() => setStep("pick")}>
          <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
          Change time
        </button>

        <div className={styles.summary}>
          <span className={styles.summaryLabel}>Selected</span>
          <span className={styles.summaryWhen}>
            {fmtDayLong(slot)} · {fmtTime(slot)}
          </span>
          <span className={styles.summaryMeta}>
            {site.booking.duration} · {timeZone.replace(/_/g, " ")}
          </span>
        </div>

        <label className={styles.field}>
          <span>Your name</span>
          <input
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Email</span>
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>
            What would you like to discuss? <em>Optional</em>
          </span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>

        {submitError && (
          <p className={styles.error} role="alert">
            {submitError}{" "}
            <a href={site.bookingUrl} target="_blank" rel="noopener noreferrer">
              Open Cal.com
            </a>
          </p>
        )}

        <button type="submit" className={styles.confirm} disabled={submitting}>
          {submitting ? "Booking…" : "Confirm booking"}
          {!submitting && <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
        </button>
      </form>
    );
  }

  // ---------------- Pick date + time ----------------
  const daySlots = activeDay ? (monthSlots?.[activeDay] ?? []) : [];

  return (
    <div className={styles.pick}>
      <div className={styles.calendar}>
        <div className={styles.monthBar}>
          <span className={styles.monthName}>
            {month.toLocaleDateString([], { month: "long" })}{" "}
            <span>{month.getFullYear()}</span>
          </span>
          <div className={styles.monthNav}>
            <button
              type="button"
              onClick={() => {
                setDay(null);
                setMonth(addMonths(month, -1));
              }}
              disabled={!canPrev}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => {
                setDay(null);
                setMonth(addMonths(month, 1));
              }}
              disabled={!canNext}
              aria-label="Next month"
            >
              <ChevronRight size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className={styles.grid} role="grid" aria-busy={loading}>
          {WEEKDAYS.map((w) => (
            <span key={w} className={styles.weekday} aria-hidden="true">
              {w}
            </span>
          ))}
          {cells.map((d, i) => {
            if (!d) return <span key={`b${i}`} />;
            const key = ymd(d);
            const available = (monthSlots?.[key]?.length ?? 0) > 0;
            const selected = key === activeDay;
            return (
              <button
                key={key}
                type="button"
                className={cx(
                  styles.day,
                  available && styles.dayAvailable,
                  selected && styles.daySelected,
                  key === ymd(today) && styles.dayToday,
                )}
                disabled={!available}
                aria-pressed={selected}
                aria-label={d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}
                onClick={() => setDay(key)}
              >
                {d.getDate()}
              </button>
            );
          })}
        </div>

        <p className={styles.tz}>Times shown in {timeZone.replace(/_/g, " ")}</p>
      </div>

      <div className={styles.slots}>
        <div className={styles.slotsHead}>
          <span className={styles.slotsDay}>{activeDay ? fmtDayShort(activeDay) : "Pick a date"}</span>
          <div className={styles.clockToggle} role="group" aria-label="Time format">
            <button type="button" aria-pressed={!use24h} onClick={() => setUse24h(false)}>
              12h
            </button>
            <button type="button" aria-pressed={use24h} onClick={() => setUse24h(true)}>
              24h
            </button>
          </div>
        </div>

        {loading && !monthSlots ? (
          <p className={styles.state}>Loading availability…</p>
        ) : loadError ? (
          <p className={styles.state}>
            Couldn&apos;t load availability.{" "}
            <button type="button" className={styles.link} onClick={() => loadMonth(month, true)}>
              Try again
            </button>{" "}
            or{" "}
            <a href={site.bookingUrl} target="_blank" rel="noopener noreferrer" className={styles.link}>
              book on Cal.com
            </a>
          </p>
        ) : daySlots.length === 0 ? (
          <p className={styles.state}>No open times this month - try the next one.</p>
        ) : (
          <ul className={styles.slotList}>
            {daySlots.map((iso) => (
              <li key={iso}>
                <button type="button" className={styles.slot} onClick={() => pickSlot(iso)}>
                  {fmtTime(iso)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
