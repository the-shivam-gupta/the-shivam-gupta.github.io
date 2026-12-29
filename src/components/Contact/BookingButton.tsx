"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Clock, Video, X } from "lucide-react";
import { setScrollLocked } from "@/lib/lenis-instance";
import { site } from "@/data/site";
import { prefersReducedMotion } from "@/animations/reducedMotion";
import { cx } from "@/lib/utils";
import { BookingFlow } from "./BookingFlow";
import { createCrumple, type Crumple } from "./paperCrumple";
import styles from "./BookingModal.module.scss";

// Booking pop-up: editorial intro panel + a custom calendar (BookingFlow)
// that reads live availability from Cal.com and books through Cal.com's
// API. No third-party script is loaded at all.

interface BookingButtonProps {
  className?: string;
  ariaLabel: string;
  children: ReactNode;
}

export function BookingButton({ className, ariaLabel, children }: BookingButtonProps) {
  const [mounted, setMounted] = useState(false); // modal stays mounted after first open
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<Crumple | null>(null); // only while animating

  const close = useCallback((e?: { preventDefault(): void; stopPropagation(): void }) => {
    // Swallow the tap so it can't fall through to the header's hamburger,
    // which sits right under the close button on mobile.
    e?.preventDefault();
    e?.stopPropagation();
    if (paperRef.current) return; // let the paper finish first
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  // Crumple from the CTA into the pop-up on open, and back again on close.
  // Set up before paint, so the pop-up never flashes in its final state.
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;

    const root = rootRef.current;
    const backdrop = backdropRef.current;
    const dialog = dialogRef.current;
    const trigger = triggerRef.current;
    if (!root || !backdrop || !dialog || !trigger || prefersReducedMotion()) return;

    const paper = createCrumple({ root, backdrop, dialog, trigger });
    if (!paper) return;
    paperRef.current = paper;
    const finish = () => {
      paper.destroy();
      paperRef.current = null;
      // The real CTA stays blank while its sheet is the open pop-up.
      if (open) trigger.style.opacity = "0";
    };
    paper.timeline.eventCallback("onComplete", finish);
    paper.timeline.eventCallback("onReverseComplete", finish);
    // Closing runs the very same timeline backwards.
    if (!open) paper.timeline.progress(1, true);
    paper.ready.then(
      () => {
        if (paperRef.current !== paper) return;
        if (open) paper.timeline.play();
        else paper.timeline.reverse();
      },
      finish, // couldn't paint: just show the end state
    );
  }, [open]);

  useEffect(
    () => () => {
      paperRef.current?.destroy();
      paperRef.current = null;
    },
    [],
  );

  // Open: lock page scroll, focus close, Esc + focus trap.
  useEffect(() => {
    if (!open) return;
    setScrollLocked(true);
    const html = document.documentElement;
    html.classList.add("booking-open", "booking-dim");
    closeRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      setScrollLocked(false);
      html.classList.remove("booking-dim");
      // Make the header tappable again only after the paper is back in place.
      window.setTimeout(() => html.classList.remove("booking-open"), 2600);
    };
  }, [open, close]);

  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Modified clicks keep normal link behaviour (new tab/window).
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setMounted(true);
    setOpen(true);
  };

  return (
    <>
      <a
        ref={triggerRef}
        href={site.bookingUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        data-magnetic
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={onClick}
      >
        {children}
      </a>

      {mounted &&
        createPortal(
          <div
            ref={rootRef}
            className={cx(styles.root, open && styles.open)}
            aria-hidden={!open}>
            <div ref={backdropRef} className={styles.backdrop} onClick={close} />

            <div
              ref={dialogRef}
              className={styles.dialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby="booking-title"
              data-lenis-prevent
            >
              <button
                ref={closeRef}
                type="button"
                className={styles.close}
                onClick={close}
                aria-label="Close booking"
                tabIndex={open ? 0 : -1}
              >
                <X size={18} strokeWidth={1.5} />
              </button>

              <aside className={styles.intro}>
                <span className={styles.label}>Book a call</span>
                <h2 id="booking-title" className={styles.title}>
                  Have something{" "}
                  <br />
                  in mind?
                </h2>
                <p className={styles.desc}>
                  A quick conversation about your project, a role or an idea. Pick a time
                  that suits you - the calendar shows my live availability.
                </p>

                <dl className={styles.meta}>
                  <div className={styles.metaRow}>
                    <dt>
                      <Clock size={15} strokeWidth={1.5} aria-hidden="true" />
                      Duration
                    </dt>
                    <dd>{site.booking.duration}</dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt>
                      <Video size={15} strokeWidth={1.5} aria-hidden="true" />
                      Meeting
                    </dt>
                    <dd>{site.booking.type}</dd>
                  </div>
                </dl>
              </aside>

              <div className={styles.booker}>
                <BookingFlow open={open} />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
