"use client";

import { site } from "@/data/site";
import { scrollToTarget } from "@/lib/lenis-instance";
import { cx } from "@/lib/utils";
import { BackToTop } from "./BackToTop";
import styles from "./styles.module.scss";

// What this site actually runs on.
const STACK = [
  { name: "Next.js", role: "Framework" },
  { name: "GSAP", role: "Animation" },
  { name: "Lenis", role: "Smooth scroll" },
  { name: "WebGL", role: "3D graphics" },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <div className={styles.brand}>
          <button
            type="button"
            className={styles.logo}
            onClick={() => scrollToTarget("#top")}
            aria-label="Back to top"
          >
            {site.shortName}
            <span className={styles.logoDot} aria-hidden="true">
              .
            </span>
          </button>
          <p className={styles.tagline}>{site.tagline}</p>
        </div>

        {/* Centre column (desktop/tablet): the stack behind this site. */}
        <div className={cx(styles.col, styles.info)}>
          <span className={styles.colLabel}>Built with</span>
          <ul className={styles.stack}>
            {STACK.map((item) => (
              <li key={item.name} className={styles.stackRow}>
                <span className={styles.stackName}>{item.name}</span>
                <span className={styles.stackRole}>{item.role}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.col}>
          <span className={styles.colLabel}>Navigate</span>
          <nav className={styles.nav} aria-label="Footer">
            <button
              type="button"
              className={styles.navLink}
              onClick={() => scrollToTarget("#top")}
            >
              Home
            </button>
            {site.nav.map((item) => (
              <button
                key={item.href}
                type="button"
                className={styles.navLink}
                onClick={() => scrollToTarget(item.href)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Editorial signature - decorative. */}
      <p className={styles.wordmark} aria-hidden="true">
        {site.name}
        <span>.</span>
      </p>

      <div className={styles.bottom}>
        <p className={styles.copyright}>
          © {year} {site.name}. All rights reserved.
        </p>
        <BackToTop />
      </div>
    </footer>
  );
}
