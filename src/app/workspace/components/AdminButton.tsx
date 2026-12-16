'use client';

import { ReactNode } from 'react';

interface AdminButtonProps {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  icon?: ReactNode;
}

export default function AdminButton({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  className = '',
  icon,
}: AdminButtonProps) {
  const baseClasses =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] disabled:opacity-50 disabled:cursor-not-allowed';

  const variantClasses = {
    primary:
      'border-[1.5px] border-[#0D0D10] bg-[#1E45FB] text-white hover:bg-[#1738D8]',
    secondary:
      'border-[1.5px] border-[#0D0D10] bg-white text-[#0D0D10] hover:bg-[#F8F8F6]',
    danger: 'border-[1.5px] border-[#0D0D10] bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-600',
    ghost: 'text-[#2E2E35] hover:bg-[#F8F8F6] hover:text-[#0D0D10]',
  };

  const sizeClasses = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-9 px-4 text-sm',
    lg: 'h-10 px-5 text-sm',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      aria-disabled={disabled || loading}
      aria-label={loading ? 'Memproses...' : undefined}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : (
        <>
          {icon && <span aria-hidden="true">{icon}</span>}
          {children}
        </>
      )}
    </button>
  );
}
