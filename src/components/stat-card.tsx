import { Card, CardContent } from "@/components/ui/card";
import { InfoTooltip } from "@/components/info-tooltip";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  tooltip,
  icon,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tooltip?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="flex h-full flex-col justify-between gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span>{label}</span>
            {tooltip ? <InfoTooltip content={tooltip} /> : null}
          </div>
          {icon ? (
            <span className="text-muted-foreground/70 [&_svg]:size-4">{icon}</span>
          ) : null}
        </div>
        <div>
          <div className="tnum text-2xl font-semibold tracking-tight">
            {value}
          </div>
          {hint ? (
            <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {hint}
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
