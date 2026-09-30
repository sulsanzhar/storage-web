"use client";

import { useTranslations } from "next-intl";
import { StatusMessage } from "@/components/ui/StatusMessage/StatusMessage";
import styles from "@/components/ui/StatusMessage/StatusMessage.module.scss";

type ErrorPageProps = {
  error: Error & { digest?: string };
  retry: () => void;
};

export default function ErrorPage({ retry }: ErrorPageProps) {
  const t = useTranslations("Error");

  return (
    <StatusMessage title={t("title")} description={t("description")}>
      <button type="button" className={styles.action} onClick={() => retry()}>
        {t("retry")}
      </button>
    </StatusMessage>
  );
}
