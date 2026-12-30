import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import {
  CheckCircle2,
  X,
  AlertTriangle,
  FileSpreadsheet,
  FileText,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../lib/utils";

export const inputCls =
 "w-full min-w-0 rounded-[10px] border border-slate-900/75 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 sm:text-[15px]";

export function Card({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const hasBg = /(^|\s)bg-/.test(className ?? "");
  const hasBorder = /(^|\s)border(-|\s|$)/.test(className ?? "");
  const base = cn(
 "rounded-[12px]",
    !hasBg && "bg-white",
    !hasBorder && "border border-slate-900/80",
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          base,
 "press w-full text-left hover:bg-slate-50 active:translate-y-[1px]",
          className,
        )}
      >
        {children}
      </button>
    );
  }
  return <div className={cn(base, className)}>{children}</div>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "soft";
  size?: "sm" | "md" | "lg";
  full?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  full,
  className,
  children,
  ...rest
}: ButtonProps) {
  const variants: Record<string, string> = {
    primary:
 "border border-slate-900 bg-slate-900 text-white hover:bg-slate-800 active:translate-y-[1px]",
    secondary:
 "border border-slate-900/80 bg-white text-slate-900 hover:bg-slate-100 active:translate-y-[1px]",
    soft: "border border-slate-900/15 bg-slate-100 text-slate-900 hover:bg-slate-200",
    ghost: "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
    danger:
 "border border-rose-700 bg-rose-500 text-white hover:bg-rose-600 active:translate-y-[1px]",
  };
  const sizes: Record<string, string> = {
    sm: "h-8 px-3.5 text-[12px] rounded-[8px] gap-1.5",
    md: "h-11 px-5 text-[13.5px] rounded-[10px] gap-2",
    lg: "h-13 px-6 text-[15px] rounded-[10px] gap-2",
  };
  return (
    <button
      type="button"
      className={cn(
 "press inline-flex items-center justify-center font-bold tracking-tight whitespace-nowrap disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        sizes[size],
        full ? "w-full min-w-0" : "shrink-0",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="relative block">
        {label && (
          <span className="absolute -top-2 left-3 z-10 rounded-[4px] bg-white px-1.5 text-[11px] font-medium tracking-[0.04em] text-slate-500">
            {label}
          </span>
        )}
        {children}
      </span>
      {hint && (
        <span className="mt-1.5 block text-[12px] leading-relaxed text-slate-400 desc">{hint}</span>
      )}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className, ...rest } = props;
  return <input className={cn(inputCls, className)} {...rest} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className, ...rest } = props;
  return <textarea className={cn(inputCls, "min-h-[84px] resize-y", className)} {...rest} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className, children, ...rest } = props;
  return (
    <select className={cn(inputCls, "appearance-none bg-white pr-9", className)} {...rest}>
      {children}
    </select>
  );
}

export function Badge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
 "inline-flex items-center gap-1 rounded-[6px] border border-slate-900/10 px-2 py-1 font-mono text-[10px] leading-none font-bold tracking-[0.08em] uppercase",
 "bg-slate-100 text-slate-600",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SectionTitle({
  title,
  eyebrow,
  action,
  className,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-2", className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-1 text-slate-500">{eyebrow}</p>}
        <h2 className="display text-[17px] text-slate-900">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow text-slate-500">{eyebrow}</p>}
        <h1 className="display mt-1.5 text-[27px] text-slate-900 md:text-[32px]">{title}</h1>
        {subtitle && (
          <p className="mx-auto mt-1.5 max-w-[48ch] text-balance text-[13px] leading-snug text-slate-500">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div className="flex justify-center [&>*]:w-auto [&>*]:shrink-0">{action}</div>
      )}
    </div>
  );
}

export function ExportButtons({
  onExcel,
  onPdf,
  disabled,
  fixedWidth = true,
  className,
}: {
  onExcel: () => void;
  onPdf: () => void;
  disabled?: boolean;
  /** true: 212 px di layar lebar; false: ikut lebar induk (mis. di dalam modal) */
  fixedWidth?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid w-full shrink-0 grid-cols-2 gap-2",
        fixedWidth && "sm:w-[212px]",
        className,
      )}
    >
      <Button
        size="sm"
        variant="secondary"
        className="w-full justify-center"
        onClick={onExcel}
        disabled={disabled}
      >
        <FileSpreadsheet size={14} /> Excel
      </Button>
      <Button
        size="sm"
        variant="secondary"
        className="w-full justify-center"
        onClick={onPdf}
        disabled={disabled}
      >
        <FileText size={14} /> PDF
      </Button>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  desc,
  action,
}: {
  icon: LucideIcon;
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-slate-400 bg-white/70 px-6 py-10 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[10px] border border-slate-900/15 bg-slate-100 text-slate-700">
        <Icon size={24} />
      </div>
      <h3 className="display text-[16px] text-slate-900">{title}</h3>
      {desc && <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-slate-500 desc">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: T; label: string; icon?: LucideIcon }>;
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
 "flex rounded-[10px] border border-slate-900/75 bg-slate-100 p-1",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
 "flex flex-1 items-center justify-center gap-1.5 rounded-[7px] border px-3 py-2 text-[13px] font-bold tracking-tight transition",
              active
                ? "border-slate-900/70 bg-white text-slate-900"
                : "border-transparent text-slate-500",
            )}
          >
            {Icon && <Icon size={15} />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden
      />
      <div className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[16px] border border-slate-900/80 bg-white shadow-[0_-8px_32px_rgba(21,20,15,0.2)] md:max-w-lg md:rounded-[14px]">
        <div className="flex justify-center pt-2.5 md:hidden">
          <span className="h-1 w-10 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-2">
          <div className="min-w-0">
            <h3 className="display text-[19px] text-slate-900">{title}</h3>
            {subtitle && <p className="mt-1 text-[13px] text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-slate-100 text-slate-600 transition hover:bg-slate-200"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto border-t border-slate-200 px-5 py-4">{children}</div>
        {footer && (
          <div className="border-t border-slate-900/80 bg-slate-50 px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:pb-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Hapus",
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" full onClick={onCancel}>
            Batal
          </Button>
          <Button variant="danger" full onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-rose-300 bg-rose-50 text-rose-500">
          <AlertTriangle size={20} />
        </div>
        <p className="pt-1 text-[14px] leading-relaxed text-slate-600 desc">{message}</p>
      </div>
    </Modal>
  );
}

interface ToastItem {
  id: number;
  message: string;
  kind: "success" | "error";
}

const ToastContext = createContext<(message: string, kind?: "success" | "error") => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const notify = (message: string, kind: "success" | "error" = "success") => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev.slice(-2), { id, message, kind }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  };

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-8">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
 "pointer-events-auto flex items-center gap-2 rounded-[10px] border px-4 py-2.5 text-[13px] font-bold shadow-[0_6px_18px_rgba(21,20,15,0.18)]",
              t.kind === "error"
                ? "border-rose-700 bg-rose-500 text-white"
                : "border-slate-900 bg-slate-900 text-white",
            )}
          >
            {t.kind === "error" ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
