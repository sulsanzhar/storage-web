import type { ReactNode } from "react";
import styles from "./StatusMessage.module.scss";

type StatusMessageProps = {
  title: string;
  description: string;
  children?: ReactNode;
};

export function StatusMessage({ title, description, children }: StatusMessageProps) {
  return (
    <main className={styles.root}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.description}>{description}</p>
      {children}
    </main>
  );
}
