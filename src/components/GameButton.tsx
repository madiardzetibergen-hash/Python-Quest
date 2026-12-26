import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type GameButtonVariant = 'gold' | 'green' | 'dark' | 'parchment' | 'danger';

interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const VARIANT_CLASS: Record<GameButtonVariant, string> = {
  gold: 'game-btn-gold',
  green: 'game-btn-green',
  dark: 'game-btn-dark',
  parchment: 'game-btn-parchment',
  danger: 'game-btn-danger',
};

const SIZE_CLASS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'px-3.5 py-2 text-sm min-h-[44px]',
  md: 'px-5 py-2.5 text-base min-h-[46px]',
  lg: 'px-6 py-3 text-lg min-h-[52px]',
};

export function GameButton({
  variant = 'gold',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: GameButtonProps) {
  return (
    <button
      type={type}
      className={`game-btn ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
