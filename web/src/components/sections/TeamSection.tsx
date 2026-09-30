import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { copy } from '@/lib/copy';
import { Modal, PlusTriggerButton } from '@/components/ui/modal';

export function TeamSection() {
  const t = copy.ko.team;
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const activeMember = activeIdx !== null ? t.members[activeIdx] : null;

  return (
    <section
      id="team"
      className="w-full bg-[#f5f5f7] text-[#1d1d1f] py-[80px] max-[640px]:py-[48px]"
    >
      <div className="max-w-[980px] mx-auto px-[24px]">
        <h2 className="typo-display-lg text-[#1d1d1f] m-0">{t.title}</h2>

        <div className="mt-[32px] grid grid-cols-1 min-[641px]:grid-cols-2 gap-[24px]">
          {t.members.map((member, idx) => (
            <div
              key={member.handle}
              onClick={() => setActiveIdx(idx)}
              className="rounded-[18px] bg-[#ffffff] border border-[#e0e0e0] p-[24px] flex items-center justify-between gap-[16px] cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-[12px]">
                  <h3 className="typo-body-strong text-[#1d1d1f] m-0">
                    {member.handle}
                  </h3>
                  <a
                    href={member.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-[4px] typo-caption text-[#0066cc] no-underline hover:underline"
                  >
                    GitHub
                    <ArrowUpRight className="w-[14px] h-[14px]" />
                  </a>
                </div>

                <p className="typo-caption text-[#7a7a7a] mt-[6px] mb-0">
                  {member.role}
                </p>
              </div>

              <PlusTriggerButton
                onClick={() => setActiveIdx(idx)}
                label={`${member.handle} 담당 영역 상세 보기`}
              />
            </div>
          ))}
        </div>
      </div>

      {activeMember && (
        <Modal
          open={activeIdx !== null}
          onClose={() => setActiveIdx(null)}
          eyebrow={activeMember.role}
          title={activeMember.handle}
          theme="light"
        >
          <p className="typo-body text-[#333333] m-0">{activeMember.scope}</p>

          <div className="mt-[20px] pt-[16px] border-t border-[#e0e0e0]">
            <a
              href={activeMember.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-[4px] typo-body text-[#0066cc] no-underline hover:underline"
            >
              GitHub 프로필 열기 ({activeMember.githubUrl})
              <ArrowUpRight className="w-[16px] h-[16px]" />
            </a>
          </div>
        </Modal>
      )}
    </section>
  );
}
