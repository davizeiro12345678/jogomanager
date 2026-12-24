import { createContext, useContext } from "react";

export interface FieldControl {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  busy: boolean;
  disabled: boolean;
}

export const FieldContext = createContext<FieldControl | null>(null);

/** Props a control inherits from the Field around it; its own props win. */
export function useFieldControl() {
  const field = useContext(FieldContext);
  if (!field) return {};
  return {
    id: field.id,
    "aria-describedby": field.describedBy,
    "aria-invalid": field.invalid || undefined,
    "aria-busy": field.busy || undefined,
    disabled: field.disabled || undefined,
  };
}
