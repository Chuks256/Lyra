import { useCallback, useEffect, useState } from 'react';
import './landing.css';
import { LandingNav } from './components/LandingNav';
import { LandingHero } from './components/LandingHero';
import { CommandSection } from './components/CommandSection';
import { NumbersSection } from './components/NumbersSection';
import { StartSection } from './components/StartSection';
import { ModelSection } from './components/ModelSection';
import { AgentSection } from './components/AgentSection';
import { AnyAgentSection } from './components/AnyAgentSection';
import { PrivacySection } from './components/PrivacySection';
import { WorkflowSection } from './components/WorkflowSection';
import { Playground } from './components/Playground';
import { InstallSection } from './components/InstallSection';
import { LandingFooter } from './components/LandingFooter';
import { OnboardingGate } from './components/OnboardingGate';
import { useAppStore } from '../store/app-store';

interface Props {
  onNavigateToApp: () => void;
}

export function LandingPage({ onNavigateToApp }: Props) {
  const theme = useAppStore((s) => s.theme);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('lyra-landing');
    const prevTitle = document.title;
    document.title = 'Lyra. Your AI. Your machine. Your agents.';
    return () => {
      document.documentElement.classList.remove('lyra-landing');
      document.title = prevTitle;
    };
  }, []);

  const go = useCallback(() => {
    window.history.pushState({}, '', '/app');
    window.dispatchEvent(new PopStateEvent('popstate'));
    onNavigateToApp();
  }, [onNavigateToApp]);

  return (
    <div className="lyra-landing-root" data-theme={theme}>
      {showOnboarding ? (
        <OnboardingGate
          onClose={() => setShowOnboarding(false)}
          onNavigateToApp={go}
        />
      ) : (
        <>
          <LandingNav onGetStarted={() => setShowOnboarding(true)} />
          <div className="ly-nav-spacer" />
          <LandingHero onLaunch={() => setShowOnboarding(true)} onNavigateToApp={go} />
          <CommandSection />
          <NumbersSection />
          <StartSection />
          <ModelSection />
          <AgentSection />
          <AnyAgentSection />
          <PrivacySection />
          <WorkflowSection />
          <Playground />
          <InstallSection />
          <LandingFooter />
        </>
      )}
    </div>
  );
}
