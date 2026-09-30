import { useState } from 'react';
import { copy } from '@/lib/copy';
import { buttonVariants } from '@/components/ui/button';
import { Modal, PlusTriggerButton } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

export function HeroSection() {
  const t = copy.ko.hero;
  const repoUrl = copy.ko.github.repoUrl;
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <section className="w-full bg-[#ffffff] text-[#1d1d1f] py-[80px] max-[640px]:py-[48px]">
      <div className="max-w-[980px] mx-auto px-[24px] flex flex-col items-center text-center">
        <p className="typo-caption-strong text-[#7a7a7a] uppercase tracking-[0.04em] mb-[12px]">
          {t.eyebrow}
        </p>

        <h1 className="typo-hero-display text-[#1d1d1f] m-0">
          {t.title}
        </h1>

        <p className="typo-lead text-[#1d1d1f] mt-[12px] mb-0">
          {t.subtitle}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-[12px] mt-[24px]">
          <a
            href="#demo"
            className={cn(buttonVariants({ variant: 'default' }), 'no-underline')}
          >
            {t.primaryCta}
          </a>
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'bg-[#ffffff] no-underline'
            )}
          >
            {t.secondaryCta}
          </a>
        </div>

        {/* Product artifact preview resting on white canvas with the single Apple product shadow */}
        <div
          onClick={() => setModalOpen(true)}
          className="w-full max-w-[720px] mt-[48px] rounded-[18px] bg-[#1d1d1f] text-[#ffffff] shadow-product overflow-hidden text-left cursor-pointer"
        >
          <div className="flex items-center justify-between px-[20px] py-[12px] bg-[#252527] border-b border-white/[0.08]">
            <div className="flex items-center gap-[8px]">
              <span className="w-[10px] h-[10px] rounded-full bg-[#7a7a7a]/50" />
              <span className="w-[10px] h-[10px] rounded-full bg-[#7a7a7a]/50" />
              <span className="w-[10px] h-[10px] rounded-full bg-[#7a7a7a]/50" />
            </div>
            <span className="typo-fine-print text-[#cccccc] font-mono">
              flucxor — symbolic differentiation
            </span>
            <span className="typo-fine-print text-[#7a7a7a]">C99 / AST</span>
          </div>

          <div className="p-[24px] flex items-center justify-between gap-[16px]">
            <div className="font-mono text-[15px] leading-[1.65]">
              <div className="text-[#cccccc]">{t.sampleInput}</div>
              <div className="mt-[4px] text-[#2997ff] font-semibold">
                → {t.sampleOutput}
              </div>
            </div>

            <PlusTriggerButton
              onClick={() => setModalOpen(true)}
              label="수식 변환 과정 상세 보기"
            />
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        eyebrow={t.eyebrow}
        title="기호 미분 변환 상세"
        theme="dark"
      >
        <p className="typo-body text-[#cccccc] m-0">{t.description}</p>

        <div className="mt-[20px] rounded-[11px] bg-[#1d1d1f] border border-white/[0.08] p-[20px] font-mono text-[14px] flex flex-col gap-[14px]">
          <div>
            <div className="typo-fine-print text-[#7a7a7a] mb-[4px]">
              Infix Input
            </div>
            <div className="text-[#ffffff]">2*x^3 + 7 + sin(3*x)</div>
          </div>

          <div className="pt-[12px] border-t border-white/[0.08]">
            <div className="typo-fine-print text-[#7a7a7a] mb-[4px]">
              Postfix (Shunting-yard)
            </div>
            <div className="text-[#ffffff]">2 x 3 ^ * 7 + 3 x * sin +</div>
          </div>

          <div className="pt-[12px] border-t border-white/[0.08]">
            <div className="typo-fine-print text-[#7a7a7a] mb-[4px]">
              Folded Derivative
            </div>
            <div className="text-[#2997ff] font-semibold">
              6*x^2 + 3*cos(3*x)
            </div>
          </div>

          <div className="pt-[12px] border-t border-white/[0.08]">
            <div className="typo-fine-print text-[#7a7a7a] mb-[4px]">
              LaTeX Output
            </div>
            <div className="text-[#f5f5f7]">{t.sampleLatex}</div>
          </div>
        </div>
      </Modal>
    </section>
  );
}
