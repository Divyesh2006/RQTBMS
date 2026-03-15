import { forwardRef, ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-xl font-semibold tracking-tight transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] disabled:hover:translate-y-0',
  {
    variants: {
      variant: {
        primary:
          'bg-gradient-to-r from-primary via-primary-600 to-primary-700 text-white shadow-[0_14px_30px_-16px_rgba(40,48,214,0.85)] hover:-translate-y-px hover:shadow-[0_18px_35px_-16px_rgba(40,48,214,0.95)] focus:ring-primary',
        secondary:
          'bg-gradient-to-r from-accent via-accent-600 to-accent-700 text-white shadow-[0_14px_30px_-16px_rgba(8,183,187,0.75)] hover:-translate-y-px hover:shadow-[0_18px_35px_-16px_rgba(8,183,187,0.9)] focus:ring-accent',
        outline:
          'border border-neutral-300 bg-white text-neutral-700 hover:border-primary/40 hover:bg-primary-50 hover:text-primary focus:ring-primary',
        ghost: 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 focus:ring-neutral-300',
        danger:
          'bg-gradient-to-r from-error to-error-dark text-white shadow-[0_12px_30px_-16px_rgba(220,38,38,0.8)] hover:-translate-y-px hover:shadow-[0_16px_34px_-16px_rgba(220,38,38,0.9)] focus:ring-error',
        success:
          'bg-gradient-to-r from-success to-success-dark text-white shadow-[0_12px_30px_-16px_rgba(5,150,105,0.8)] hover:-translate-y-px hover:shadow-[0_16px_34px_-16px_rgba(5,150,105,0.9)] focus:ring-success',
        link: 'text-primary underline-offset-4 hover:underline focus:ring-0',
      },
      size: {
        sm: 'h-9 px-3.5 text-sm',
        md: 'h-11 px-5 text-sm',
        lg: 'h-12 px-6 text-base',
        xl: 'h-14 px-8 text-lg',
        icon: 'h-11 w-11',
        'icon-sm': 'h-9 w-9',
        'icon-lg': 'h-12 w-12',
      },
      fullWidth: {
        true: 'w-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      fullWidth,
      isLoading,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, fullWidth, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : leftIcon ? (
          <span className="mr-2">{leftIcon}</span>
        ) : null}
        {children}
        {rightIcon && !isLoading && <span className="ml-2">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants };
