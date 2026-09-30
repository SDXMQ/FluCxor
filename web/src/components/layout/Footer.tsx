import { copy } from '@/lib/copy';

export function Footer() {
  const t = copy.ko.footer;
  const nav = copy.ko.nav;

  return (
    <footer className="w-full bg-[#f5f5f7] text-[#333333] py-[32px] border-t border-[#e0e0e0]">
      <div className="max-w-[980px] mx-auto px-[24px] flex flex-col min-[641px]:flex-row items-start min-[641px]:items-center justify-between gap-[16px]">
        <p className="typo-fine-print text-[#7a7a7a] m-0">
          {t.copyright} · GPL-3.0
        </p>

        <div className="flex flex-wrap items-center gap-[20px]">
          <a
            href="#pipeline"
            className="typo-fine-print text-[#333333] hover:text-[#0066cc] no-underline"
          >
            {nav.pipeline}
          </a>
          <a
            href="#demo"
            className="typo-fine-print text-[#333333] hover:text-[#0066cc] no-underline"
          >
            {nav.demo}
          </a>
          <a
            href="#tech-stack"
            className="typo-fine-print text-[#333333] hover:text-[#0066cc] no-underline"
          >
            {nav.techStack}
          </a>
          <a
            href="#source"
            className="typo-fine-print text-[#333333] hover:text-[#0066cc] no-underline"
          >
            {nav.source}
          </a>
          <a
            href="#team"
            className="typo-fine-print text-[#333333] hover:text-[#0066cc] no-underline"
          >
            {nav.team}
          </a>
          <a
            href={copy.ko.github.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="typo-fine-print text-[#333333] hover:text-[#0066cc] no-underline"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
