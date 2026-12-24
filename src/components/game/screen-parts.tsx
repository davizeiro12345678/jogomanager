/**
 * The visual pieces of the screen kit. They know nothing about the career
 * shell, so any page (and the showcase in /ui-kit.html) can use them alone.
 * Screens keep importing from screen-kit.tsx, which re-exports everything.
 */
import { Link } from "@tanstack/react-router";
import {
  Children,
  isValidElement,
  useId,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { type ContentState, StatePanel } from "@/components/ui/content-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** Cabeçalho padrão de tela: nome, contexto e ações. */
export function ScreenHeader({
  title,
  eyebrow,
  description,
  actions,
  titleKey,
  icon,
  className,
  id,
}: {
  title?: ReactNode;
  titleKey?: string;
  icon?: ReactNode;
  eyebrow?: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  id?: string;
}) {
  const { t } = useT();
  return (
    <header
      className={cn("screen-heading flex flex-wrap items-end justify-between gap-4", className)}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="font-display text-xs uppercase tracking-[0.25em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h1
          id={id}
          className="screen-title mt-1 flex items-center gap-3 font-display text-2xl tracking-tight sm:text-3xl"
        >
          {icon ? (
            <span aria-hidden="true" className="screen-title-icon">
              {icon}
            </span>
          ) : null}
          {titleKey ? t(titleKey) : title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/**
 * Cartão de seção: título, uma ação opcional e o conteúdo. `state` troca o
 * conteúdo por carregando, vazio ou erro; `locked` diz por que ainda não abre.
 */
export function SectionCard({
  title,
  action,
  state,
  locked,
  children,
  className = "",
  ...props
}: Omit<ComponentPropsWithoutRef<"section">, "title"> & {
  title?: string;
  action?: ReactNode;
  state?: ContentState | undefined;
  locked?: string | undefined;
  children?: ReactNode;
  className?: string;
}) {
  const heading = useId();
  return (
    <section
      {...props}
      aria-labelledby={props["aria-labelledby"] ?? (title ? heading : undefined)}
      aria-disabled={locked ? true : undefined}
      className={cn(
        "game-section surface-card rounded-2xl border border-border/70 p-4 sm:p-6",
        className,
      )}
    >
      {title || action ? (
        <header className="section-card-head mb-4 flex flex-wrap items-center justify-between gap-3">
          {title ? (
            <h2
              id={heading}
              className="screen-section-title font-display text-sm font-semibold tracking-wide"
            >
              {title}
            </h2>
          ) : (
            <span />
          )}
          {action}
        </header>
      ) : null}
      {locked ? <p className="mb-3 text-sm text-muted-foreground">{locked}</p> : null}
      {state ? (
        <StatePanel state={state} />
      ) : locked ? (
        <div inert className="opacity-50">
          {children}
        </div>
      ) : (
        children
      )}
    </section>
  );
}

/** Faixa de estatísticas: até 4 cartões lado a lado, empilhando no celular. */
export function StatStrip({ stats }: { stats: { label: string; value: string; hint?: string }[] }) {
  return (
    <dl className="stat-strip grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="stat-cell surface-card rounded-xl border border-border/70 px-4 py-3"
        >
          <dt className="text-xs text-muted-foreground">{stat.label}</dt>
          <dd className="mt-1 font-mono text-xl font-bold tabular-nums">{stat.value}</dd>
          {stat.hint ? <dd className="text-xs text-muted-foreground">{stat.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** Botão principal do jogo. Os estados vêm de Button; aqui só muda o tamanho. */
export function PrimaryButton({ type = "button", className, ...props }: ButtonProps) {
  return <Button type={type} {...props} className={cn("career-primary-button px-6", className)} />;
}

/** Link com aparência de botão primário. */
export function PrimaryLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn(buttonVariants(), "px-6")}>
      {children}
    </Link>
  );
}

/** Radix owns keyboard navigation, focus, selected state and panel IDs. */
export function ScreenTabs({
  value,
  onValueChange,
  tabs,
  state,
  children,
  label,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  tabs: readonly { value: string; label: ReactNode; disabled?: boolean }[];
  /** Replaces the open panel only; the other tabs stay available. */
  state?: ContentState | undefined;
  children?: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <Tabs value={value} onValueChange={onValueChange} className={cn("screen-tabs", className)}>
      <TabsList aria-label={label} className="screen-tabs-list">
        {tabs.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value} disabled={tab.disabled}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={value} className="screen-tab-panel">
        {state ? <StatePanel state={state} /> : children}
      </TabsContent>
    </Tabs>
  );
}

/** Keyboard users can scroll a wide table; its caption explains the content. */
export function DataTable({
  label,
  state,
  fit,
  children,
  className,
}: {
  label: string;
  /** Shown in place of the table while there are no rows to read. */
  state?: ContentState | undefined;
  /** On a phone: a card for each row, or the first column kept in place. */
  fit?: "cards" | "pin";
  children?: ReactNode;
  className?: string;
}) {
  if (state) {
    return (
      <div role="region" aria-label={label}>
        <StatePanel state={state} />
      </div>
    );
  }
  const hasCaption = Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === "caption",
  );
  return (
    <div
      className={cn("screen-table-wrap", fit && "file-table", className)}
      data-fit={fit}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table className="screen-data-table w-full text-sm">
        {hasCaption ? null : <caption className="sr-only">{label}</caption>}
        {children}
      </table>
    </div>
  );
}
