import { Building } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center justify-center gap-2 text-lg font-bold tracking-tighter", className)}>
      <Building className="h-6 w-6 text-primary" />
      <span>OfficeZen</span>
    </Link>
  );
}
