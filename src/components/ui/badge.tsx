import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[var(--border)] bg-[var(--background-soft)] text-[var(--foreground)]',
        primary: 'border-transparent bg-[var(--primary)] text-[var(--primary-foreground)]',
        accent:
          'border-[var(--accent)]/25 bg-[var(--accent)]/10 text-[var(--accent)]',
        success:
          'border-[var(--success)]/25 bg-[var(--success)]/10 text-[var(--success)]',
        warning:
          'border-[var(--warning)]/30 bg-[var(--warning)]/12 text-[var(--foreground)]',
        destructive:
          'border-[var(--destructive)]/25 bg-[var(--destructive)]/10 text-[var(--destructive)]',
        outline: 'border-[var(--border-strong)] bg-transparent text-[var(--muted)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
