import type { ReactNode } from 'react';

interface PaperPanelProps {
  children: ReactNode;
  className?: string;
}

export function PaperPanel({ children, className = '' }: PaperPanelProps) {
  return <div className={`parchment-panel ${className}`}>{children}</div>;
}
