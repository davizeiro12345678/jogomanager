import { CircleAlert, CircleCheck, Info } from "lucide-react";

import { Alert, AlertContent } from "@/components/ui/alert";

/**
 * How the last account action ended. The name of the message decides the tone:
 * `err_…` interrupts the screen reader, `ok_…` and the others wait their turn.
 */
export function AccountNotice<K extends string>({
  text,
  name,
  id,
}: {
  text: Readonly<Record<K, string>>;
  name: K | "";
  id?: string;
}) {
  if (!name) return null;
  const [variant, Icon] = name.startsWith("err_")
    ? (["destructive", CircleAlert] as const)
    : name.startsWith("ok_")
      ? (["success", CircleCheck] as const)
      : (["info", Info] as const);
  return (
    <Alert id={id} variant={variant}>
      <Icon aria-hidden="true" />
      <AlertContent>{text[name]}</AlertContent>
    </Alert>
  );
}
