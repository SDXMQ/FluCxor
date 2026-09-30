import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { copy } from '@/lib/copy';
import { Button } from '@/components/ui/button';
import { Modal, PlusTriggerButton } from '@/components/ui/modal';

export function TechStackSection() {
  const t = copy.ko.techStack;
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const activeItem = activeIdx !== null ? t.items[activeIdx] : null;

  const handlePrev = () => {
    if (activeIdx === null) return;
    setActiveIdx((activeIdx - 1 + t.items.length) % t.items.length);
  };

  const handleNext = () => {
    if (activeIdx === null) return;
    setActiveIdx((activeIdx + 1) % t.items.length);
  };

  return (
    <section
      id="tech-stack"
      className="w-full bg-[#2a2a2c] text-[#ffffff] py-[80px] max-[640px]:py-[48px]"
    >
      <div className="max-w-[980px] mx-auto px-[24px]">
        <div className="flex flex-col min-[641px]:flex-row min-[641px]:items-end justify-between gap-[12px]">
          <h2 className="typo-display-lg text-[#ffffff] m-0">{t.title}</h2>
          <p className="typo-caption text-[#cccccc] font-mono m-0">
            Zero-Dependency C99 Core · WebAssembly Runtime
          </p>
        </div>

        <div className="mt-[32px] grid grid-cols-1 min-[641px]:grid-cols-2 min-[834px]:grid-cols-3 gap-[24px]">
          {t.items.map((item, idx) => (
            <div
              key={item.name}
              onClick={() => setActiveIdx(idx)}
              className="flex flex-col justify-between min-h-[148px] rounded-[18px] bg-[#272729] border border-white/[0.08] p-[24px] cursor-pointer"
            >
              <div>
                <span className="typo-fine-print text-[#2997ff] font-mono">
                  {item.category}
                </span>
                <h3 className="typo-body-strong text-[#ffffff] mt-[8px] mb-0">
                  {item.name}
                </h3>
              </div>

              <div className="mt-[20px] flex justify-end">
                <PlusTriggerButton
                  onClick={() => setActiveIdx(idx)}
                  label={`${item.name} 상세 보기`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {activeItem && (
        <Modal
          open={activeIdx !== null}
          onClose={() => setActiveIdx(null)}
          eyebrow={activeItem.category}
          title={activeItem.name}
          theme="dark"
          footer={
            <>
              <span className="typo-fine-print text-[#7a7a7a] font-mono">
                {(activeIdx ?? 0) + 1} / {t.items.length}
              </span>

              <div className="flex items-center gap-[8px]">
                <Button
                  type="button"
                  variant="utility"
                  size="sm"
                  onClick={handlePrev}
                  aria-label="이전 기술 스택"
                >
                  <ChevronLeft className="w-[15px] h-[15px]" />
                  이전
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={handleNext}
                  aria-label="다음 기술 스택"
                >
                  다음
                  <ChevronRight className="w-[15px] h-[15px]" />
                </Button>
              </div>
            </>
          }
        >
          <p className="typo-body text-[#cccccc] m-0">
            {activeItem.description}
          </p>
        </Modal>
      )}
    </section>
  );
}
