import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { cx } from "@/lib/utils";
import { site } from "@/data/site";
import { BookingButton } from "./BookingButton";
import styles from "./styles.module.scss";

const socialIcons: Record<(typeof site.socials)[number]["icon"], string> = {
  github: "GH",
  linkedin: "IN",
};

export function Contact() {
  return (
    <section id="contact" className={styles.contact}>
      <div className={styles.inner}>
        <span className={styles.label}>Contact</span>

        <h2 className={styles.heading} data-reveal-lines>
          <span className="line-mask">
            <span className="line-mask-inner">HAVE A PROJECT</span>
          </span>
          <span className="line-mask">
            <span className="line-mask-inner">IN MIND?</span>
          </span>
        </h2>

        <BookingButton
          className={styles.cta}
          ariaLabel={`Book a quick call with ${site.name}`}
        >
          <span className={styles.ctaText}>LET&apos;S TALK.</span>
          <ArrowUpRight
            className={styles.ctaArrow}
            size={64}
            strokeWidth={1.25}
            aria-hidden="true"
          />
        </BookingButton>
      </div>

      <div className={styles.foot}>
        <div className={styles.footLeft}>
          <a href={`mailto:${site.email}`} className={cx(styles.email, styles.contactLine)}>
            <Mail className={styles.contactIcon} size={16} strokeWidth={1.25} aria-hidden="true" />
            {site.email}
          </a>
          <a
            href={`tel:${site.phone.replace(/[^+\d]/g, "")}`}
            className={cx(styles.email, styles.contactLine)}
          >
            <Phone className={styles.contactIcon} size={16} strokeWidth={1.25} aria-hidden="true" />
            {site.phone}
          </a>
          <p className={cx(styles.location, styles.contactLine)}>
            <MapPin className={styles.contactIcon} size={16} strokeWidth={1.25} aria-hidden="true" />
            {site.location}
          </p>
        </div>

        <ul className={styles.socials}>
          {site.socials.map((s) => (
            <li key={s.label}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.social}
                aria-label={s.label}
              >
                <span className={styles.socialIcon}>{socialIcons[s.icon]}</span>
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}