import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
  {
    variants: {
      variant: {
        default: 'bg-neutral-100 text-neutral-700',
        primary: 'bg-primary-100 text-primary-700',
        secondary: 'bg-secondary-100 text-secondary-700',
        success: 'bg-green-100 text-green-700',
        warning: 'bg-yellow-100 text-yellow-700',
        danger: 'bg-red-100 text-red-700',
        info: 'bg-blue-100 text-blue-700',
      },
      size: {
        sm: 'text-xs px-2 py-0.5',
        md: 'text-sm px-2.5 py-0.5',
        lg: 'text-sm px-3 py-1',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

interface BadgeProps extends VariantProps<typeof badgeVariants> {
  children: React.ReactNode;
  className?: string;
}

export function Badge({ children, variant, size, className }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)}>
      {children}
    </span>
  );
}

// Table status badge
export function TableStatusBadge({ status }: { status: string }) {
  const variants: Record<string, 'success' | 'danger' | 'warning' | 'info'> = {
    AVAILABLE: 'success',
    OCCUPIED: 'danger',
    RESERVED: 'warning',
    CLEANING: 'info',
  };

  const labels: Record<string, string> = {
    AVAILABLE: 'Available',
    OCCUPIED: 'Occupied',
    RESERVED: 'Reserved',
    CLEANING: 'Cleaning',
  };

  return (
    <Badge variant={variants[status] || 'default'}>
      {labels[status] || status}
    </Badge>
  );
}

// Order status badge
export function OrderStatusBadge({ status }: { status: string }) {
  const variants: Record<string, 'default' | 'info' | 'warning' | 'success' | 'danger'> = {
    PLACED: 'default',
    CONFIRMED: 'info',
    PREPARING: 'warning',
    READY: 'success',
    SERVED: 'success',
    COMPLETED: 'success',
    CANCELLED: 'danger',
  };

  const labels: Record<string, string> = {
    PLACED: 'Placed',
    CONFIRMED: 'Confirmed',
    PREPARING: 'Preparing',
    READY: 'Ready',
    SERVED: 'Served',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  };

  return (
    <Badge variant={variants[status] || 'default'}>
      {labels[status] || status}
    </Badge>
  );
}

// Booking status badge
export function BookingStatusBadge({ status }: { status: string }) {
  const variants: Record<string, 'default' | 'info' | 'success' | 'danger' | 'warning'> = {
    PENDING: 'warning',
    CONFIRMED: 'success',
    CANCELLED: 'danger',
    COMPLETED: 'info',
    NO_SHOW: 'danger',
  };

  const labels: Record<string, string> = {
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    CANCELLED: 'Cancelled',
    COMPLETED: 'Completed',
    NO_SHOW: 'No Show',
  };

  return (
    <Badge variant={variants[status] || 'default'}>
      {labels[status] || status}
    </Badge>
  );
}

// Dietary tags
export function DietaryTag({ tag }: { tag: string }) {
  const variants: Record<string, 'success' | 'danger' | 'info' | 'warning'> = {
    veg: 'success',
    'non-veg': 'danger',
    vegan: 'success',
    'gluten-free': 'info',
    halal: 'info',
    kosher: 'info',
    spicy: 'warning',
  };

  return (
    <Badge variant={variants[tag.toLowerCase()] || 'default'} size="sm">
      {tag}
    </Badge>
  );
}
