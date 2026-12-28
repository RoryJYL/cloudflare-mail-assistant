import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { TableHead } from "@/components/ui/table";

export function MailHeading({
  label,
  count,
  hasMore,
}: {
  label: string;
  count: number;
  hasMore: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      {label}
      <span className="ms-2 text-xs font-normal text-glaze-muted" aria-live="polite">
        {t(hasMore ? "messages.loaded" : "messages.results", { count })}
      </span>
    </>
  );
}

export function SelectLoaded({
  count,
  checked,
  pending,
  onToggleAll,
}: {
  count: number;
  checked: number;
  pending: boolean;
  onToggleAll: () => void;
}) {
  const { t } = useTranslation();
  const label = t(checked === count ? "messages.deselectAll" : "messages.selectAllAria", { count });
  return (
    <TableHead scope="col" className="w-20 pr-0">
      <Checkbox
        disabled={pending}
        indeterminate={checked > 0 && checked < count}
        checked={checked === count}
        onCheckedChange={onToggleAll}
        title={label}
        aria-label={label}
        className="size-6 align-middle"
      />
    </TableHead>
  );
}

export function MailMatch({ text, keyword }: { text: string; keyword: string }) {
  if (!keyword) return text;
  const index = text.toLowerCase().indexOf(keyword.toLowerCase());
  if (index < 0) return text;
  const end = index + keyword.length;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-glaze-lemon-100 text-glaze-lemon-700">
        {text.slice(index, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}
