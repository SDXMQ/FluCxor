import { useState } from 'react';
import { Download, FolderGit2 } from 'lucide-react';
import { copy } from '@/lib/copy';
import { buttonVariants } from '@/components/ui/button';
import { Modal, PlusTriggerButton } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

export function GitHubSection() {
  const t = copy.ko.github;
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <section
      id="source"
      className="w-full bg-[#ffffff] text-[#1d1d1f] py-[80px] max-[640px]:py-[48px]"
    >
      <div className="max-w-[980px] mx-auto px-[24px] flex flex-col items-center text-center">
        <h2 className="typo-display-lg text-[#1d1d1f] m-0">{t.title}</h2>

        <p className="typo-caption text-[#7a7a7a] font-mono mt-[12px] mb-0">
          {t.licenseNote}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-[12px] mt-[24px]">
          <a
            href={t.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: 'default' }),
              'no-underline'
            )}
          >
            <FolderGit2 className="w-[17px] h-[17px]" />
            {t.primaryCta}
          </a>
          <a
            href={t.downloadUrl}
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'bg-[#ffffff] no-underline'
            )}
          >
            <Download className="w-[17px] h-[17px]" />
            {t.secondaryCta}
          </a>
          <PlusTriggerButton
            onClick={() => setModalOpen(true)}
            label="디렉터리 구조 및 라이선스 상세 보기"
          />
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        eyebrow="OPEN SOURCE REPOSITORY"
        title="디렉터리 구조 및 라이선스"
        theme="light"
      >
        <p className="typo-body text-[#333333] m-0">{t.subtitle}</p>

        <p className="typo-caption text-[#7a7a7a] font-mono mt-[12px] mb-0">
          {t.licenseNote}
        </p>

        <div className="mt-[20px] rounded-[11px] bg-[#f5f5f7] border border-[#e0e0e0] p-[20px]">
          <div className="typo-caption-strong text-[#1d1d1f] mb-[10px]">
            디렉터리 구조 (src/)
          </div>
          <pre className="m-0 font-mono text-[13px] leading-[1.6] text-[#333333] overflow-x-auto">
{`FluCxor/
├─ src/
│  ├─ ast.h      # 공용 함수 및 AST 헤더 규격
│  ├─ main.c     # CLI 엔트리포인트
│  └─ add.c      # 모듈 분리 컴파일 테스트
├─ web/          # Vite + React + WASM 데모
└─ LICENSE       # GNU GPL v3.0`}
          </pre>
        </div>
      </Modal>
    </section>
  );
}
