import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { copy } from '@/lib/copy';
import { Button } from '@/components/ui/button';
import { Modal, PlusTriggerButton } from '@/components/ui/modal';

export function PipelineSection() {
  const t = copy.ko.pipeline;
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const activeStep = activeIdx !== null ? t.steps[activeIdx] : null;

  const handlePrev = () => {
    if (activeIdx === null) return;
    setActiveIdx((activeIdx - 1 + t.steps.length) % t.steps.length);
  };

  const handleNext = () => {
    if (activeIdx === null) return;
    setActiveIdx((activeIdx + 1) % t.steps.length);
  };

  return (
    <section
      id="pipeline"
      className="w-full bg-[#272729] text-[#ffffff] py-[80px] max-[640px]:py-[48px]"
    >
      <div className="max-w-[1200px] mx-auto px-[24px]">
        <div className="flex flex-col min-[641px]:flex-row min-[641px]:items-end justify-between gap-[12px]">
          <h2 className="typo-display-lg text-[#ffffff] m-0">{t.title}</h2>
          <p className="typo-caption text-[#cccccc] font-mono m-0">
            5-Stage Symbolic Differentiation Pipeline
          </p>
        </div>

        {/* 5 Compact Step Cards */}
        <div className="mt-[32px] grid grid-cols-1 min-[641px]:grid-cols-2 min-[1069px]:grid-cols-5 gap-[17px]">
          {t.steps.map((item, idx) => (
            <article
              key={item.step}
              onClick={() => setActiveIdx(idx)}
              className="flex flex-col justify-between min-h-[180px] rounded-[18px] bg-[#2a2a2c] border border-white/[0.08] p-[24px] cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="typo-caption-strong text-[#2997ff] font-mono">
                    STEP {item.step}
                  </span>
                  <span className="typo-fine-print text-[#cccccc]">
                    {item.name}
                  </span>
                </div>

                <h3 className="typo-body-strong text-[#ffffff] mt-[14px] mb-0">
                  {item.koTitle}
                </h3>
              </div>

              <div className="mt-[24px] flex justify-end">
                <PlusTriggerButton
                  onClick={() => setActiveIdx(idx)}
                  label={`STEP ${item.step} ${item.koTitle} 상세 보기`}
                />
              </div>
            </article>
          ))}
        </div>
      </div>

      {activeStep && (
        <Modal
          open={activeIdx !== null}
          onClose={() => setActiveIdx(null)}
          eyebrow={`STEP ${activeStep.step} · ${activeStep.name}`}
          title={activeStep.koTitle}
          theme="dark"
          footer={
            <>
              <div className="flex flex-wrap items-center gap-[6px]">
                {t.steps.map((step, i) => (
                  <button
                    key={step.step}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={`btn-apple px-[10px] py-[5px] rounded-full typo-fine-print font-mono cursor-pointer border ${
                      i === activeIdx
                        ? 'bg-[#0066cc] text-[#ffffff] border-transparent'
                        : 'bg-[#1d1d1f] text-[#cccccc] border-white/[0.08]'
                    }`}
                  >
                    {step.step}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-[8px]">
                <Button
                  type="button"
                  variant="utility"
                  size="sm"
                  onClick={handlePrev}
                  aria-label="이전 단계"
                >
                  <ChevronLeft className="w-[15px] h-[15px]" />
                  이전
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={handleNext}
                  aria-label="다음 단계"
                >
                  다음
                  <ChevronRight className="w-[15px] h-[15px]" />
                </Button>
              </div>
            </>
          }
        >
          <p className="typo-body text-[#cccccc] m-0">{activeStep.detail}</p>

          <div className="mt-[20px] rounded-[11px] bg-[#1d1d1f] border border-white/[0.08] p-[17px]">
            <div className="typo-fine-print text-[#7a7a7a] font-mono mb-[6px]">
              EXAMPLE
            </div>
            <code className="block font-mono text-[14px] leading-[1.5] text-[#f5f5f7] break-words">
              {activeStep.example}
            </code>
          </div>
        </Modal>
      )}
    </section>
  );
}
