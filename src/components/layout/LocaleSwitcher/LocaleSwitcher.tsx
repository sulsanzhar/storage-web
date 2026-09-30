"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import styles from "./LocaleSwitcher.module.scss";

export function LocaleSwitcher() {
  const t = useTranslations("LocaleSwitcher");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <label className={styles.root}>
      <span className={styles.label}>{t("label")}</span>
      <select
        className={styles.select}
        value={locale}
        onChange={(event) =>
          router.replace(`${pathname}${window.location.search}`, {
            locale: event.target.value as (typeof routing.locales)[number],
          })
        }
      >
        {routing.locales.map((code) => (
          <option key={code} value={code}>
            {t(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
