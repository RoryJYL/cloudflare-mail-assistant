import { useTranslation } from "react-i18next";
import { usePatchMessage } from "@/api";
import { useToast } from "@/components/ui/toast";

export function useMailAction() {
  const { t } = useTranslation();
  const toast = useToast();
  return usePatchMessage((error) =>
    toast({ title: t("common.actionFailed", { message: error.message }), status: "error" }),
  );
}
