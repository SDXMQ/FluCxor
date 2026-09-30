import { copy } from '@/lib/copy';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function SubNav() {
  const t = copy.ko.nav;

  return (
    <div
      className="sticky top-0 z-40 w-full h-[52px] bg-[#f5f5f7]/80 border-b border-black/[0.08]"
      style={{
        backdropFilter: 'saturate(180%) blur(20px)',
        WebkitBackdropFilter: 'saturate(180%) blur(20px)',
      }}
    >
      <div className="max-w-[980px] mx-auto h-full px-[24px] flex items-center justify-between">
        <a
          href="#"
          className="typo-tagline text-[#1d1d1f] no-underline"
        >
          {t.brand}
        </a>

        <div className="flex items-center gap-[20px]">
          <a
            href="#pipeline"
            className="hidden min-[641px]:inline typo-button-utility text-[#333333] hover:text-[#0066cc] no-underline"
          >
            {t.pipeline}
          </a>
          <a
            href="#source"
            className="hidden min-[641px]:inline typo-button-utility text-[#333333] hover:text-[#0066cc] no-underline"
          >
            {t.source}
          </a>
          <a
            href="#demo"
            className={cn(
              buttonVariants({ variant: 'default', size: 'sm' }),
              'py-[6px] no-underline'
            )}
          >
            {t.ctaDemo}
          </a>
        </div>
      </div>
    </div>
  );
}
