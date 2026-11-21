"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/animations/register";
import { prefersReducedMotion } from "@/animations/reducedMotion";
import { projects } from "@/data/projects";
import { ProjectRow } from "./ProjectRow";
import styles from "./styles.module.scss";

export function Projects() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const mediaWraps = root.querySelectorAll<HTMLElement>(
        `.${styles.media}`,
      );

      mediaWraps.forEach((media) => {
        gsap.fromTo(
          media,
          { scale: 0.92, yPercent: 6 },
          {
            scale: 1.03,
            yPercent: -1,
            ease: "none",
            scrollTrigger: {
              trigger: media.parentElement,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
    }, root);

    return () => ctx.revert();
  }, []);

  // Mobile only: cards slide in alternately from the left and right and
  // slide back out when scrolled back past. Kept cheap on purpose:
  // transform + opacity only (GPU composited, no layout/paint) and one
  // short tween per card that just plays/reverses - no per-frame scrub.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;

    const mm = gsap.matchMedia();
    mm.add("(max-width: 767px)", () => {
      const cards = gsap.utils.toArray<HTMLElement>(
        root.querySelectorAll(`.${styles.project}`),
      );

      cards.forEach((card, i) => {
        gsap.fromTo(
          card,
          { xPercent: i % 2 === 0 ? -14 : 14, opacity: 0 },
          {
            xPercent: 0,
            opacity: 1,
            duration: 0.9,
            ease: "power3.out",
            force3D: true,
            scrollTrigger: {
              trigger: card,
              // Start once the card is well into view, not at the edge.
              start: "top 72%",
              toggleActions: "play none none reverse",
            },
          },
        );
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={rootRef} id="work" className={styles.projects}>
      <div className={styles.head}>
        <span className={styles.label}>Selected Work</span>
        <h2 className={styles.title} data-reveal-lines>
          <span className="line-mask">
            <span className="line-mask-inner">SELECTED</span>
          </span>
          <span className="line-mask">
            <span className="line-mask-inner">PROJECTS</span>
          </span>
        </h2>
      </div>

      <div className={styles.list}>
        {projects.map((project, i) => (
          <ProjectRow key={project.index} project={project} priority={i === 0} />
        ))}
      </div>
    </section>
  );
}