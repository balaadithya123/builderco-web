import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Editorial primitives for the "Site Office" design language.         */
/* ------------------------------------------------------------------ */

export function Eyebrow({
  children,
  className,
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  tone?: "default" | "oxide" | "olive" | "brass";
}) {
  const tones = {
    default: "text-[#5E574C] dark:text-[#A79E91]",
    oxide: "text-[#C94A25]",
    olive: "text-[#485A43] dark:text-[#9FB79A]",
    brass: "text-[#A9844F] dark:text-[#D6B57E]",
  } as const;
  return (
    <span className={cn("eyebrow inline-flex items-center gap-2", tones[tone], className)}>
      {children}
    </span>
  );
}

export function SheetMark({
  index,
  label,
}: {
  index: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="font-data text-[10px] tracking-[0.22em] text-[#C94A25]">{index}</span>
      <span className="h-px w-8 bg-[#D9D0C3] dark:bg-white/15" />
      <span className="eyebrow text-[#5E574C] dark:text-[#A79E91]">{label}</span>
    </div>
  );
}

export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  aside,
  className,
  as: Heading = "h2",
}: {
  index?: string;
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <div className={cn("flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="max-w-2xl">
        {(index || eyebrow) && (
          <div className="mb-4 flex items-center gap-3">
            {index && (
              <span className="font-data text-[10px] tracking-[0.22em] text-[#C94A25]">
                {index}
              </span>
            )}
            {index && eyebrow && <span className="h-px w-8 bg-[#D9D0C3] dark:bg-white/15" />}
            {eyebrow && (
              <span className="eyebrow text-[#5E574C] dark:text-[#A79E91]">{eyebrow}</span>
            )}
          </div>
        )}
        <Heading className="section-title text-[#17140F] dark:text-[#F7F3EA]">{title}</Heading>
        {description && (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5E574C] dark:text-[#A79E91]">
            {description}
          </p>
        )}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
}

export function Panel({
  children,
  className,
  as: Tag = "div",
  hover = false,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  as?: any;
  hover?: boolean;
  padded?: boolean;
}) {
  return (
    <Tag
      className={cn(
        "site-card",
        hover && "site-card-hover cursor-pointer",
        padded && "p-5 sm:p-6",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function StatBlock({
  label,
  value,
  suffix,
  tone = "ink",
}: {
  label: string;
  value: ReactNode;
  suffix?: ReactNode;
  tone?: "ink" | "oxide" | "olive" | "brass";
}) {
  const tones = {
    ink: "text-[#17140F] dark:text-[#F7F3EA]",
    oxide: "text-[#C94A25]",
    olive: "text-[#485A43] dark:text-[#9FB79A]",
    brass: "text-[#A9844F] dark:text-[#D6B57E]",
  } as const;
  return (
    <div>
      <div className={cn("stat-number", tones[tone])}>
        {value}
        {suffix && <span className="ml-1 font-data text-xs font-medium">{suffix}</span>}
      </div>
      <div className="mt-2 eyebrow text-[#5E574C] dark:text-[#A79E91]">{label}</div>
    </div>
  );
}

export function Tag({
  children,
  tone = "default",
  className,
}: {
  children: ReactNode;
  tone?: "default" | "oxide" | "olive" | "brass" | "ink";
  className?: string;
}) {
  const tones = {
    default: "",
    oxide: "site-chip-oxide",
    olive: "site-chip-olive",
    brass:
      "border-[#A9844F]/40 text-[#A9844F] dark:text-[#D6B57E] bg-[#F0E6D3] dark:bg-[#2D2519]",
    ink: "border-[#17140F] bg-[#17140F] text-[#FBF8F1] dark:border-[#F7F3EA] dark:bg-[#F7F3EA] dark:text-[#17140F]",
  } as const;
  return <span className={cn("site-chip", tones[tone], className)}>{children}</span>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D9D0C3] dark:border-white/15 bg-[#FBF8F1]/60 dark:bg-white/[0.02] px-6 py-16 text-center",
        className,
      )}
    >
      {icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#D9D0C3] dark:border-white/15 text-[#C94A25]">
          {icon}
        </div>
      )}
      <h3 className="font-display text-2xl text-[#17140F] dark:text-[#F7F3EA]">{title}</h3>
      {description && (
        <p className="mt-2 max-w-sm text-sm text-[#5E574C] dark:text-[#A79E91]">
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Rule({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-[#D9D0C3] dark:bg-white/10", className)} />;
}

export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="eyebrow text-[#5E574C] dark:text-[#A79E91]">{label}</dt>
      <dd className="text-sm font-medium text-[#17140F] dark:text-[#F7F3EA]">{children}</dd>
    </div>
  );
}

/* ===== Unified Card Primitives ===== */

export interface CardProps {
  children: ReactNode;
  className?: string;
  as?: React.ElementType;
  href?: string;
  onClick?: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  style?: React.CSSProperties;
  tabIndex?: number;
  role?: string;
  "aria-label"?: string;
}

export function Card({
  children,
  className,
  as: Tag = "div",
  href,
  onClick,
  onKeyDown,
  style,
  tabIndex,
  role,
  "aria-label": ariaLabel,
}: CardProps) {
  const Component = href ? "a" : Tag;
  const props = href
    ? {
        href,
        onClick: onClick
          ? (e: React.MouseEvent) => {
              e.preventDefault();
              onClick();
            }
          : undefined,
      }
    : { onClick };

  return (
    <Component
      {...props}
      className={cn("card", className)}
      style={style}
      tabIndex={tabIndex}
      role={role}
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
    >
      {children}
    </Component>
  );
}

export function CardHeader({
  children,
  className,
}: { children: ReactNode; className?: string }) {
  return <div className={cn("card-header", className)}>{children}</div>;
}

export function CardAvatar({
  children,
  className,
}: { children: ReactNode; className?: string }) {
  return <div className={cn("card-avatar", className)}>{children}</div>;
}

export function CardTitle({
  children,
  className,
  title,
}: { children: ReactNode; className?: string; title?: string }) {
  return (
    <h3
      title={title}
      className={cn(
        "min-w-0 truncate font-display text-lg font-semibold leading-tight text-[#17140F] dark:text-[#F7F3EA]",
        className,
      )}
    >
      {children}
    </h3>
  );
}

export function CardMeta({
  children,
  className,
}: { children: ReactNode; className?: string }) {
  return <p className={cn("mt-1.5 truncate text-xs font-medium text-[#5E574C] dark:text-[#B8B3AB]", className)}>{children}</p>;
}

export function CardBadge({
  children,
  className,
}: { children: ReactNode; className?: string }) {
  return <div className={cn("shrink-0", className)}>{children}</div>;
}

export function CardSection({
  children,
  className,
  divider = true,
  padded = true,
}: { children: ReactNode; className?: string; divider?: boolean; padded?: boolean }) {
  return (
    <div className={cn("card-section", !padded && "px-0", divider && "card-divider", className)}>
      {children}
    </div>
  );
}

export function CardBody({
  children,
  className,
}: { children: ReactNode; className?: string }) {
  return <div className={cn("card-body", className)}>{children}</div>;
}

export function CardRow({
  children,
  className,
}: { children: ReactNode; className?: string }) {
  return <div className={cn("flex items-center gap-1.5 text-xs text-[#5E574C] dark:text-[#B8B3AB]", className)}>{children}</div>;
}

export function CardChip({
  children,
  className,
  variant = "neutral",
}: { children: ReactNode; className?: string; variant?: "neutral" | "available" | "urgent" | "distance" }) {
  const variants = {
    neutral: "card-chip card-chip-neutral",
    available: "card-chip card-chip-available",
    urgent: "card-chip card-chip-urgent",
    distance: "card-chip card-chip-distance",
  };
  return <span className={cn(variants[variant], className)}>{children}</span>;
}

export function CardFooter({
  children,
  className,
}: { children: ReactNode; className?: string }) {
  return <div className={cn("card-footer", className)}>{children}</div>;
}

/* ===== Location Modal Primitives ===== */

export interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
}

export function LocationModal({
  isOpen,
  onClose,
  children,
  title = "Select Area",
}: LocationModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="location-modal" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="location-modal-title">
      <div ref={panelRef} className="location-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="location-modal-header">
          <h2 id="location-modal-title" className="font-semibold text-[#17140F] dark:text-white">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#D9D0C3] text-[#5E574C] transition hover:border-[#C94A25]/50 hover:text-[#17140F] dark:border-[#3a3630] dark:text-[#B8B3AB] dark:hover:text-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div className="location-modal-body">{children}</div>
      </div>
    </div>
  );
}

export function LocationModalSection({
  title,
  children,
  className,
}: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("location-modal-section", className)}>
      <p className="location-modal-section-title">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function LocationInput({
  value,
  onChange,
  onSubmit,
  placeholder,
  className,
}: { value: string; onChange: (v: string) => void; onSubmit?: () => void; placeholder: string; className?: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 flex items-center rounded-xl border-2 border-[#D9D0C3] dark:border-[#3a3630] bg-[#F2EEE5] dark:bg-[#22201C] px-3 py-2 focus-within:border-[#C94A25] transition">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[#5E574C] dark:text-[#B8B3AB] mr-2 shrink-0"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0"/><circle cx="12" cy="10" r="3"/></svg>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && onSubmit) { e.preventDefault(); onSubmit(); } }}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm text-[#17140F] dark:text-white outline-none placeholder:text-[#9E958F]"
          autoFocus
        />
      </div>
    </div>
  );
}

export function LocationActions({
  onApply,
  onReset,
  hasLocation,
  applyText = "Apply",
  resetText = "Reset",
  className,
}: { onApply: () => void; onReset?: () => void; hasLocation: boolean; applyText?: string; resetText?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 pt-1", className)}>
      <button type="button" onClick={onApply} className="flex-1 rounded-full bg-[#C94A25] hover:bg-[#A93516] text-white py-2 text-sm font-bold transition cursor-pointer">
        {applyText}
      </button>
      {hasLocation && onReset && (
        <button type="button" onClick={onReset} className="rounded-full border-2 border-[#D9D0C3] dark:border-[#3a3630] px-3.5 py-2 text-sm font-medium text-[#5E574C] dark:text-[#B8B3AB] hover:text-[#17140F] dark:hover:text-white cursor-pointer">
          {resetText}
        </button>
      )}
    </div>
  );
}

export function CardDivider({ className }: { className?: string }) {
  return <div className={cn("card-divider", className)} />;
}

export function StatRow({
  label,
  value,
  className,
}: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className="eyebrow text-[#7A7265] dark:text-[#B8B3AB]">{label}</p>
      <p className="font-data text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA]">{value}</p>
    </div>
  );
}

/* Fixed CardAction with href support */
export interface CardActionProps {
  children: ReactNode;
  className?: string;
  variant?: "whatsapp" | "call";
  locked?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  href?: string;
  target?: string;
  rel?: string;
  "aria-label"?: string;
}

export function CardAction({
  children,
  className,
  variant = "whatsapp",
  locked = false,
  onClick,
  href,
  target,
  rel,
  "aria-label": ariaLabel,
}: CardActionProps) {
  const variants = {
    whatsapp: locked ? "card-btn card-btn-locked" : "card-btn card-btn-whatsapp",
    call: locked ? "card-btn card-btn-call-locked" : "card-btn card-btn-call",
  };
  const isLink = !!href;
  const Component = href ? "a" : "button";
  const props = href ? { href, target, rel } : { onClick };

  return (
    <Component
      {...props}
      className={cn(variants[variant], className)}
      aria-label={ariaLabel}
    >
      {children}
    </Component>
  );
}

/* LocationChip with disabled support */
export function LocationChip({
  children,
  onClick,
  className,
  variant = "default",
  disabled = false,
}: { children: ReactNode; onClick?: () => void; className?: string; variant?: "default" | "primary"; disabled?: boolean }) {
  const variants = {
    default: "location-chip",
    primary: "location-chip-primary",
  };
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn(variants[variant], className, disabled && "opacity-60 cursor-not-allowed")}>
      {children}
    </button>
  );
}
