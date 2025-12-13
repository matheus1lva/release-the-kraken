import { ReactNode } from 'react';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
  animate?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-700 text-slate-300 border-slate-600',
  success: 'bg-green-900/30 text-green-300 border-green-700',
  warning: 'bg-amber-900/30 text-amber-300 border-amber-700',
  error: 'bg-red-900/30 text-red-300 border-red-700',
  info: 'bg-blue-900/30 text-blue-300 border-blue-700',
};

export function Badge({ children, variant = 'default', className = '', animate = false }: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-md border
        ${variantStyles[variant]}
        ${animate ? 'animate-pulse' : ''}
        ${className}
      `}
    >
      {children}
    </span>
  );
}
