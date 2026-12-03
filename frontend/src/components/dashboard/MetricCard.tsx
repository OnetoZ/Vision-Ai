import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: ReactNode;
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
  valueSuffix?: string;
}

const MetricCard = ({
  title,
  value,
  change,
  changeLabel,
  icon,
  variant = 'default',
  onClick,
  valueSuffix,
}: MetricCardProps) => {
  const getChangeColor = () => {
    if (!change) return 'text-muted-foreground';
    if (change > 0) return 'text-success';
    if (change < 0) return 'text-destructive';
    return 'text-muted-foreground';
  };

  const getChangeIcon = () => {
    if (!change) return <Minus className="w-3 h-3" />;
    if (change > 0) return <TrendingUp className="w-3 h-3" />;
    return <TrendingDown className="w-3 h-3" />;
  };

  const variantStyles = {
    default: 'text-muted-foreground',
    primary: 'text-primary',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-destructive',
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/90 dark:bg-[#18151d] p-3.5 relative overflow-hidden group transition-all duration-200 flex flex-col justify-between min-h-[118px]",
        onClick && "cursor-pointer hover:border-[#8f6b97]/40 dark:hover:border-[#c8a8ce]/40 hover:bg-white dark:hover:bg-[#1f1b26] active:scale-[0.99]"
      )}
      onClick={onClick}
    >
      {/* Top: Value + Delta matching My Portfolio tiles */}
      <div>
        <p className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight tabular-nums leading-tight">
          {value}{valueSuffix && <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400 ml-0.5">{valueSuffix}</span>}
        </p>
        {change !== undefined && (
          <div className={cn('flex items-center gap-1 text-[11px] font-medium mt-0.5', getChangeColor())}>
            {getChangeIcon()}
            <span>{change > 0 ? `+${change}` : change}{variant === 'default' ? '' : '%'}</span>
          </div>
        )}
      </div>

      {/* Bottom: Icon + Name on left, Tag/Count on right */}
      <div className="flex items-end justify-between gap-2 pt-3">
        <div className="flex flex-col gap-1 min-w-0">
          <div className={cn('w-6 h-6 rounded-md bg-zinc-200/80 dark:bg-[#231e2a] flex items-center justify-center', variantStyles[variant])}>
            {icon}
          </div>
          <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 truncate">{title}</p>
        </div>
        {changeLabel && (
          <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium shrink-0">{changeLabel}</p>
        )}
      </div>
    </div>
  );
};

export default MetricCard;
