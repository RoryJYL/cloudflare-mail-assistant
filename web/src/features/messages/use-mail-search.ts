import { MAIL_SEARCH_LIMIT } from "@server/api/contract";
import { type ChangeEvent, type FormEvent, useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

export function useMailSearch(
  applied: string,
  onChange: (patch: { q: string }, opts: { replace: boolean }) => void,
) {
  const { t } = useTranslation();
  const errorId = useId();
  const [value, setValue] = useState(applied);
  const [composing, setComposing] = useState(false);
  const [previous, setPrevious] = useState(applied);
  if (previous !== applied) {
    setPrevious(applied);
    setValue(applied);
  }

  const q = value.trim();
  const invalid = q.length > MAIL_SEARCH_LIMIT;
  const pending = q !== applied;
  useEffect(() => {
    if (composing || invalid || !pending) return;
    const timer = setTimeout(() => onChange({ q }, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [q, pending, invalid, onChange, composing]);

  return {
    invalid,
    pending,
    errorId,
    error: t("messages.searchTooLong", { limit: MAIL_SEARCH_LIMIT }),
    submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (!composing && !invalid && pending) onChange({ q }, { replace: true });
    },
    input: {
      value,
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? errorId : undefined,
      onCompositionStart: () => setComposing(true),
      onCompositionEnd: () => setComposing(false),
      onChange: (event: ChangeEvent<HTMLInputElement>) => setValue(event.target.value),
      onClear: () => {
        setValue("");
        onChange({ q: "" }, { replace: true });
      },
    },
  };
}
