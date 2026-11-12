import { copy } from '@/lib/copy';

export function Footer() {
  const t = copy.ko.footer;

  return (
    <footer className="w-full bg-[#f5f5f7] text-[#333333] py-[64px] border-t border-[#e0e0e0]">
      <div className="max-w-[980px] mx-auto px-[24px]">
        {/* Navigation / Directory Columns */}
        <nav
          aria-label="Footer Navigation"
          className="grid grid-cols-1 min-[641px]:grid-cols-3 gap-[32px] min-[641px]:gap-[24px] pb-[32px] border-b border-[#e0e0e0]"
        >
          {t.columns.map((column) => (
            <div key={column.heading} className="flex flex-col">
              <h3 className="typo-caption-strong text-[#1d1d1f] mb-[12px]">
                {column.heading}
              </h3>
              <ul className="list-none p-0 m-0 flex flex-col">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target={link.external ? '_blank' : undefined}
                      rel={link.external ? 'noopener noreferrer' : undefined}
                      className="typo-dense-link text-[#333333] hover:text-[#0066cc] no-underline block"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {/* Legal Disclaimer & Copyright */}
        <div className="pt-[24px] flex flex-col min-[641px]:flex-row items-start min-[641px]:items-center justify-between gap-[12px] typo-fine-print text-[#7a7a7a]">
          <p className="m-0 leading-normal">
            {t.legal}
          </p>
          <p className="m-0 whitespace-nowrap">
            {t.copyright}
          </p>
        </div>
      </div>
    </footer>
  );
}
