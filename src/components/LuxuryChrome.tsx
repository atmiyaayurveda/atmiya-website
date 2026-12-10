import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext.tsx';

export const GoldSeparator: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`gold-hairline w-full ${className}`} aria-hidden="true" />
);

export const RevealSupport: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (revealed) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -20px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [revealed]);

  return (
    <div ref={ref} className={`reveal-support ${revealed ? 'is-revealed' : ''} ${className}`}>
      {children}
    </div>
  );
};

export const MagneticButton: React.FC<{
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'gold' | 'gold-solid' | 'ghost';
  className?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
}> = ({
  children,
  href,
  onClick,
  variant = 'primary',
  className = '',
  type = 'button',
  disabled = false,
}) => {
  const { navigate } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent) => {
    if (!ref.current || window.matchMedia('(pointer: coarse)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    setPos({
      x: (e.clientX - (rect.left + rect.width / 2)) * 0.14,
      y: (e.clientY - (rect.top + rect.height / 2)) * 0.14,
    });
  };

  const baseStyles =
    'lg-btn relative z-[20] font-nav tracking-[0.06em] disabled:opacity-50 disabled:cursor-not-allowed';
  const variants = {
    primary: 'text-[#FFFFFF]',
    secondary: 'text-[#FFFFFF]',
    gold: 'text-[#FFE69A]',
    'gold-solid': 'lg-btn-gold text-[#24152F]',
    ghost: 'text-[#F7F3EA]',
  };
  const isSolid = variant === 'gold-solid';

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setPos({ x: 0, y: 0 })}
      className="inline-block transition-transform duration-200"
      style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` }}
    >
      {href ? (
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault();
            navigate(href);
          }}
          data-lg-surface={isSolid ? undefined : '0'}
          data-lg-light={isSolid ? undefined : '0'}
          className={`${baseStyles} ${variants[variant]} ${className}`}
        >
          <span className="lg-content">{children}</span>
        </a>
      ) : (
        <button
          type={type}
          onClick={onClick}
          disabled={disabled}
          data-lg-surface={isSolid ? undefined : '0'}
          data-lg-light={isSolid ? undefined : '0'}
          className={`${baseStyles} ${variants[variant]} ${className}`}
        >
          <span className="lg-content">{children}</span>
        </button>
      )}
    </div>
  );
};
