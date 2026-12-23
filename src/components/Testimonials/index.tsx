import { Award, BookOpen, HeartHandshake } from "lucide-react";
import { testimonials, type TestimonialKind } from "@/data/testimonials";
import styles from "./styles.module.scss";

const KIND_ICON = {
  award: Award,
  publication: BookOpen,
  volunteer: HeartHandshake,
} as const;

const KIND_LABEL: Record<TestimonialKind, string> = {
  client: "Client feedback",
  award: "Award",
  publication: "Publication",
  volunteer: "Volunteering",
};

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function Testimonials() {
  const featured = testimonials.find((t) => t.kind === "client");
  const recognitions = testimonials.filter((t) => t.kind !== "client");

  return (
    <section id="testimonials" className={styles.testimonials} aria-label="Testimonials and recognition">
      <div className={styles.head}>
        <span className={styles.label}>Kind words</span>
        <h2 className={styles.title} data-reveal-lines>
          <span className="line-mask">
            <span className="line-mask-inner">PROOF,</span>
          </span>
          <span className="line-mask">
            <span className="line-mask-inner">NOT PROMISES.</span>
          </span>
        </h2>
      </div>

      {featured && (
        <figure className={styles.featured} data-reveal>
          <span className={styles.mark} aria-hidden="true">
            &ldquo;
          </span>
          <blockquote className={styles.quote}>{featured.quote}</blockquote>
          <figcaption className={styles.credit}>
            <span className={styles.avatar} aria-hidden="true">
              {initials(featured.author)}
            </span>
            <span className={styles.creditText}>
              <span className={styles.creditName}>{featured.author}</span>
              <span className={styles.creditRole}>{featured.role}</span>
            </span>
            <span className={styles.tag}>{featured.company}</span>
          </figcaption>
        </figure>
      )}

      <ul className={styles.grid}>
        {recognitions.map((t) => {
          const Icon = KIND_ICON[t.kind as keyof typeof KIND_ICON];
          return (
            <li key={t.author} className={styles.card} data-reveal>
              <div className={styles.cardTop}>
                <span className={styles.iconWrap}>
                  <Icon size={18} strokeWidth={1.6} />
                </span>
                <span className={styles.kind}>{KIND_LABEL[t.kind]}</span>
              </div>
              <h3 className={styles.cardTitle}>{t.author}</h3>
              <p className={styles.cardRole}>{t.role}</p>
              <p className={styles.cardText}>{t.quote}</p>
              <p className={styles.cardFoot}>{t.company}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
