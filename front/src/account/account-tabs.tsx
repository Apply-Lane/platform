'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LLM_SETTINGS_PATH } from '@/llm/provider';

const tabs = [
  { href: '/account', label: 'Cuenta local' },
  { href: LLM_SETTINGS_PATH, label: 'LLM' },
];

export function AccountTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Secciones de Cuenta"
      className="flex max-w-full gap-25 self-start rounded-full bg-surface-secondary p-25"
    >
      {tabs.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className="rounded-full px-100 py-50 button-sm text-text-secondary focus-ring transition-[background-color,color,scale] duration-[var(--dur-color)] ease-brand hover:text-text-primary active:scale-[.98] aria-[current=page]:bg-surface-inverted aria-[current=page]:text-text-inverted"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
