import type { ComponentProps } from "react";
import {
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldLabel,
  NumberFieldUnit,
  NumberField as Numeric,
} from "./ui/number-field";

export function NumberField({
  label,
  unit,
  inputInvalid,
  ...props
}: ComponentProps<typeof Numeric> & { label: string; unit: string; inputInvalid?: boolean }) {
  return (
    <Numeric {...props}>
      <NumberFieldLabel>{label}</NumberFieldLabel>
      <NumberFieldGroup>
        <NumberFieldDecrement aria-label={`− ${label}`} />
        <NumberFieldInput aria-invalid={inputInvalid || undefined} />
        <NumberFieldUnit>{unit}</NumberFieldUnit>
        <NumberFieldIncrement aria-label={`+ ${label}`} />
      </NumberFieldGroup>
    </Numeric>
  );
}
