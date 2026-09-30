import { useTranslations } from "next-intl";
import { StatusMessage } from "@/components/ui/StatusMessage/StatusMessage";
import styles from "@/components/ui/StatusMessage/StatusMessage.module.scss";
import { Link } from "@/i18n/navigation";

export default function NotFoundPage() {
  const t = useTranslations("NotFound");

  return (
    <StatusMessage title={t("title")} description={t("description")}>
      <Link href="/" className={styles.action}>
        {t("home")}
      </Link>
    </StatusMessage>
  );
}
