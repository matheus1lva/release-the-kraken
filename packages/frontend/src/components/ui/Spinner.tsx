interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeStyles = {
  sm: 'w-8 h-8',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

export function Spinner({ size = 'md', className = '' }: SpinnerProps) {
  return (
    <div
      className={`
        border-4 border-blue-900 border-t-blue-500 rounded-full animate-spin
        ${sizeStyles[size]}
        ${className}
      `}
    />
  );
}
