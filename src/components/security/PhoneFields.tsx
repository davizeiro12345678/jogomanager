import type { ComponentProps } from "react";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { AccountSecurityText } from "@/i18n/account-security-messages";

type Props = { text: AccountSecurityText; value: string };

export type PhoneChannel = "sms" | "whatsapp";

/** Number, channel and code: the same three fields wherever a phone is confirmed. */
export function PhoneField({
  text,
  invalid,
  onValue,
  ...props
}: Props & { invalid: boolean; onValue: (value: string) => void } & Omit<
    ComponentProps<"input">,
    "value"
  >) {
  return (
    <Field label={text.phone} hint={text.phoneExample} error={invalid ? text.err_phone : undefined}>
      <Input
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        maxLength={16}
        onChange={(event) => onValue(event.target.value)}
        {...props}
      />
    </Field>
  );
}

export function ChannelField({
  text,
  value,
  onValue,
}: Props & { onValue: (value: PhoneChannel) => void }) {
  return (
    <Field label={text.channel}>
      <NativeSelect value={value} onChange={(event) => onValue(event.target.value as PhoneChannel)}>
        <option value="sms">SMS</option>
        <option value="whatsapp">WhatsApp</option>
      </NativeSelect>
    </Field>
  );
}

export function CodeField({
  text,
  value,
  invalid,
  onValue,
}: Props & { invalid: boolean; onValue: (value: string) => void }) {
  return (
    <Field label={text.code} error={invalid ? text.err_code : undefined}>
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={10}
        value={value}
        onChange={(event) => onValue(event.target.value)}
      />
    </Field>
  );
}
