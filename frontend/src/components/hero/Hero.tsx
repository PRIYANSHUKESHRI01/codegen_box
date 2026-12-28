import { Container } from "@/components/layout/Container";
import { HeroBackground } from "./HeroBackground";
import { HeroContent } from "./HeroContent";
import { HeroStage } from "./HeroStage";

export function Hero() {
  return (
    <section aria-label="AptRun" className="relative isolate w-full overflow-x-clip pb-14 pt-1 sm:pb-20">
      <HeroBackground />
      <Container size="xl">
        <HeroContent />
        <div className="relative z-10 px-1 sm:px-0">
          <HeroStage />
        </div>
      </Container>
    </section>
  );
}
