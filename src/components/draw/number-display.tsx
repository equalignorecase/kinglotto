import { cn } from "@/lib/utils";

export function NumberBoxes({
  value,
  size = "md",
  className,
}: {
  value: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClasses = {
    sm: "size-6 text-[11px] rounded-[4px]",
    md: "size-8 text-sm rounded-md",
    lg: "size-10 text-lg rounded-md sm:size-12 sm:text-xl",
  } as const;

  return (
    <span className={cn("inline-flex gap-1", className)}>
      {[...value].map((digit, index) => (
        <span
          key={`${digit}-${index}`}
          className={cn(
            "tnum inline-flex items-center justify-center border border-border/90 bg-background font-semibold leading-none text-foreground",
            sizeClasses[size],
          )}
        >
          {digit}
        </span>
      ))}
    </span>
  );
}

export function NumberChips({
  numbers,
  size = "sm",
  max,
  className,
}: {
  numbers: string[];
  size?: "sm" | "md";
  max?: number;
  className?: string;
}) {
  const visible = max ? numbers.slice(0, max) : numbers;
  const remaining = numbers.length - visible.length;

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {visible.map((number) => (
        <span
          key={number}
          className={cn(
            "tnum inline-flex items-center rounded-md border border-border/80 bg-muted/50 px-2 py-0.5 font-semibold leading-5 text-foreground",
            size === "sm" ? "text-[11px]" : "text-xs",
          )}
        >
          {number}
        </span>
      ))}
      {remaining > 0 ? (
        <span className="text-[11px] text-muted-foreground">
          +{remaining}
        </span>
      ) : null}
    </span>
  );
}
