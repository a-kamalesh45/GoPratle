import Link from 'next/link';
import type { ReactNode } from 'react';

export type BrutalistButtonVariant =
  | 'burgundy'
  | 'ivory'
  | 'burgundy-light'
  | 'dark-light';

export type BrutalistButtonSize = 'sm' | 'md';

interface BrutalistButtonBaseProps {
  children: ReactNode;
  variant?: BrutalistButtonVariant;
  size?: BrutalistButtonSize;
  className?: string;
  ariaLabel?: string;
}

interface BrutalistLinkProps extends BrutalistButtonBaseProps {
  href: string;
  onClick?: () => void;
}

interface BrutalistActionProps extends BrutalistButtonBaseProps {
  href?: never;
  onClick: () => void;
  type?: 'button' | 'submit' | 'reset';
}

export type BrutalistButtonProps = BrutalistLinkProps | BrutalistActionProps;

export default function BrutalistButton({
  children,
  variant = 'burgundy',
  size = 'md',
  className = '',
  ariaLabel,
  ...rest
}: BrutalistButtonProps) {
  const classes =
    `tactile-btn tactile-btn-${variant} tactile-btn-${size}${
      className ? ` ${className}` : ''
    }`;

  if ('href' in rest && typeof rest.href === 'string') {
    const { href, onClick } = rest;
    if (href.startsWith('#')) {
      return (
        <a
          href={href}
          className={classes}
          aria-label={ariaLabel}
          onClick={onClick}
        >
          {children}
        </a>
      );
    }

    return (
      <Link
        href={href}
        className={classes}
        aria-label={ariaLabel}
        onClick={onClick}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      type={rest.type ?? 'button'}
      className={classes}
      aria-label={ariaLabel}
      onClick={rest.onClick}
    >
      {children}
    </button>
  );
}
