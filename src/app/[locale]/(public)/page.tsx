import { notFound } from "next/navigation";
import { hasLocale, useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { LocaleSwitcher } from "@/components/layout/LocaleSwitcher/LocaleSwitcher";
import { routing } from "@/i18n/routing";
import styles from "./page.module.scss";

export default function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);

  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  const t = useTranslations("Home");

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <LocaleSwitcher />
      </header>
      <main className={styles.main}>
        <h1 className={styles.title}>{t("title")}</h1>
        <p className={styles.subtitle}>{t("subtitle")}</p>
      </main>
    </div>
  );
}
