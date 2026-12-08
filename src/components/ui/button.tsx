import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-[var(--radius-md)] text-sm font-medium tracking-[-0.005em] transition-[background-color,color,border-color,transform,box-shadow] duration-200 ease-[var(--ease-standard)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:pointer-events-none disabled:opacity-55 select-none [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--primary)] text-[var(--primary-foreground)] hover:shadow-[var(--shadow-sm)] hover:-translate-y-[1px] active:translate-y-0',
        destructive:
          'bg-[var(--destructive)] text-white hover:opacity-90',
        outline:
          'border border-[var(--border)] bg-transparent text-[var(--foreground-body)] hover:bg-[var(--background-soft-2)] hover:border-[var(--border-strong)]',
        secondary:
          'bg-[var(--background-soft-2)] text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--border-strong)]',
        ghost:
          'bg-transparent text-[var(--foreground-body)] hover:bg-[var(--background-soft-2)] hover:text-[var(--foreground)]',
        link: 'text-[var(--accent)] underline-offset-4 hover:underline hover:text-[var(--accent-deep)]',
      },
      size: {
        default: 'min-h-11 px-5 py-2.5 text-sm',
        sm: 'min-h-11 px-3.5 text-[13px]',
        lg: 'h-12 px-6 text-[15px]',
        icon: 'min-h-11 min-w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
