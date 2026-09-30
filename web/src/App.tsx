import { GlobalNav } from '@/components/layout/GlobalNav';
import { SubNav } from '@/components/layout/SubNav';
import { HeroSection } from '@/components/sections/HeroSection';
import { PipelineSection } from '@/components/sections/PipelineSection';
import { DemoSection } from '@/components/sections/DemoSection';
import { TechStackSection } from '@/components/sections/TechStackSection';
import { GitHubSection } from '@/components/sections/GitHubSection';
import { TeamSection } from '@/components/sections/TeamSection';
import { Footer } from '@/components/layout/Footer';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-[#ffffff] text-[#1d1d1f]">
      <GlobalNav />
      <SubNav />
      <main className="flex-1">
        <HeroSection />
        <PipelineSection />
        <DemoSection />
        <TechStackSection />
        <GitHubSection />
        <TeamSection />
      </main>
      <Footer />
    </div>
  );
}
