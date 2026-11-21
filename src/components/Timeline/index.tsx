"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/animations/register";
import { prefersReducedMotion } from "@/animations/reducedMotion";
import { timeline } from "@/data/timeline";
import { formatNumber } from "@/lib/utils";
import styles from "./styles.module.scss";

export function Timeline() {
  const rootRef = useRef<HTMLElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const list = root.querySelector<HTMLElement>(`.${styles.list}`);
      if (!list) return;

      gsap.fromTo(
        fillRef.current,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: list,
            start: "top 75%",
            end: "bottom 60%",
            scrub: 0.4,
            onUpdate: (self) => {
              if (counterRef.current) {
                counterRef.current.textContent = formatNumber(
                  Math.round(self.progress * 100),
                );
              }
            },
          },
        },
      );
    }, root);

    return () => ctx.revert();
  }, []);

  // Mobile only: each milestone "arrives" as it scrolls into the reading
  // zone - its rail node fills, its year lights up and its text comes up
  // from a dimmed state. Classes (not inline styles) so they never clash
  // with the global data-reveal fade on the <li>.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;

    const mm = gsap.matchMedia();
    mm.add("(max-width: 767px)", () => {
      const list = root.querySelector<HTMLElement>(`.${styles.list}`);
      if (!list) return;
      const items = Array.from(list.querySelectorAll<HTMLElement>(`.${styles.item}`));

      list.classList.add(styles.listLive);
      const triggers = items.map((item) =>
        ScrollTrigger.create({
          trigger: item,
          start: "top 62%",
          end: "bottom 62%",
          toggleClass: { targets: item, className: styles.itemCurrent },
          onEnter: () => item.classList.add(styles.itemReached),
          onLeaveBack: () => item.classList.remove(styles.itemReached),
          onRefresh: (self) => {
            item.classList.toggle(styles.itemReached, self.progress > 0);
          },
        }),
      );

      return () => {
        triggers.forEach((t) => t.kill());
        list.classList.remove(styles.listLive);
        items.forEach((item) =>
          item.classList.remove(styles.itemReached, styles.itemCurrent),
        );
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={rootRef} id="about" className={styles.timeline}>
      <div className={styles.grid}>
        <div className={styles.head}>
          <span className={styles.label}>About - The Journey</span>
          <h2 className={styles.title} data-reveal-lines>
            <span className="line-mask">
              <span className="line-mask-inner">FROM</span>
            </span>
            <span className="line-mask">
              <span className="line-mask-inner">CURIOSITY</span>
            </span>
            <span className="line-mask">
              <span className="line-mask-inner">TO CRAFT.</span>
            </span>
          </h2>
          <p className={styles.note} data-reveal="fade" data-delay="0.1">
            From Computer Science fundamentals to full-stack production -
            education, open source and shipped client work.
          </p>
          <p className={styles.counter} aria-hidden="true">
            <span ref={counterRef}>00</span>
            <span className={styles.counterSuffix}>%</span>
          </p>
        </div>

        <div className={styles.railWrap}>
          <div className={styles.rail} aria-hidden="true">
            <div ref={fillRef} className={styles.railFill} />
          </div>

          <ol className={styles.list}>
            {timeline.map((item) => (
              <li key={item.year} className={styles.item} data-reveal>
                <span className={styles.year}>{item.year}</span>
                <div className={styles.body}>
                  <h3 className={styles.itemTitle}>{item.title}</h3>
                  <p className={styles.itemText}>{item.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}