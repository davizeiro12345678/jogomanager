import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** The code of an authenticator app: six digits, whatever else is pasted with them. */
export function SixDigitField({
  label,
  value,
  onValue,
}: {
  label: string;
  value: string;
  onValue: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <Input
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        value={value}
        onChange={(event) => onValue(event.target.value.replace(/\D/g, "").slice(0, 6))}
        required
      />
    </Field>
  );
}
