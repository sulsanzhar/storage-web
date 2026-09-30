"use client";

import { StatusMessage } from "@/components/ui/StatusMessage/StatusMessage";
import styles from "@/components/ui/StatusMessage/StatusMessage.module.scss";
import "@/styles/globals.scss";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  retry: () => void;
};

export default function GlobalError({ retry }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body>
        <StatusMessage
          title="Something went wrong"
          description="An unexpected error occurred. Please try again."
        >
          <button type="button" className={styles.action} onClick={() => retry()}>
            Try again
          </button>
        </StatusMessage>
      </body>
    </html>
  );
}
