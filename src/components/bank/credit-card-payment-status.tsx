import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";

const tones = {
  draft: "neutral",
  posted: "success",
  cancelled: "neutral",
  void: "neutral",
} as const;

export function CreditCardPaymentStatusBadge({ status }: { status: keyof typeof tones }) {
  const t = useTranslations("creditCardPayments.status");
  return (
    <Badge dot tone={tones[status]}>
      {t(status)}
    </Badge>
  );
}
