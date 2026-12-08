import Link from "next/link";
import { RANGES, type Range } from "@/lib/ranges";
import styles from "./RangeSwitch.module.css";

export function RangeSwitch({ basePath, current }: { basePath: string; current: Range }) {
  return (
    <nav aria-label="Chart range" className={styles.switch}>
      {RANGES.map((range) => (
        <Link
          key={range.id}
          href={`${basePath}?range=${range.id}`}
          // Each range is one bars call; fetch it only when it is picked.
          prefetch={false}
          scroll={false}
          aria-current={range.id === current.id ? "page" : undefined}
          title={range.label}
          className={styles.option}
        >
          {range.id}
        </Link>
      ))}
    </nav>
  );
}
