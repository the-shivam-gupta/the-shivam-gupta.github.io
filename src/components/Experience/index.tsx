"use client";

import { useState } from "react";
import { Briefcase, GitPullRequest, GraduationCap, Plus } from "lucide-react";
import { experience } from "@/data/experience";
import { cx } from "@/lib/utils";
import styles from "./styles.module.scss";

const ICONS = {
  briefcase: Briefcase,
  study: GraduationCap,
  opensource: GitPullRequest,
} as const;

export function Experience() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="experience" className={styles.experience}>
      <header className={styles.head} data-reveal>
        <div>
          <span className={styles.label}>Experience</span>
          <h2 className={styles.title}>Where I&rsquo;ve worked &amp; grown</h2>
        </div>
        <span className={styles.count}>
          {String(experience.length).padStart(2, "0")} chapters
        </span>
      </header>

      <ul className={styles.list}>
        {experience.map((item, i) => {
          const isOpen = openIndex === i;
          const panelId = `exp-panel-${i}`;
          const buttonId = `exp-button-${i}`;
          const Icon = ICONS[item.icon];

          return (
            <li
              key={item.period}
              className={cx(styles.item, isOpen && styles.open)}
              data-reveal
            >
              <button
                type="button"
                id={buttonId}
                className={styles.row}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? -1 : i)}
              >
                <span className={styles.icon} aria-hidden="true">
                  <Icon size={20} strokeWidth={1.5} />
                </span>

                <span className={styles.titles}>
                  <span className={styles.role}>{item.role}</span>
                  <span className={styles.company}>
                    {item.company} · {item.location}
                  </span>
                </span>

                <span className={styles.period}>{item.period}</span>

                <span className={styles.toggle} aria-hidden="true">
                  <Plus size={20} strokeWidth={1.6} />
                </span>
              </button>

              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className={styles.panel}
              >
                <div className={styles.panelInner}>
                  <div className={styles.panelBody}>
                    <div className={styles.summary}>
                      <p className={styles.desc}>{item.description}</p>
                      <ul className={styles.tech}>
                        {item.tech.map((t) => (
                          <li key={t} className={styles.chip}>
                            {t}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <ul className={styles.achievements}>
                      {item.achievements.map((a) => (
                        <li key={a} className={styles.achievement}>
                          {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
