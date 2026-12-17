import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ExperienceLoadingScreen from './ExperienceLoadingScreen';

export interface LoadingPageProps {
  onCompleteNavigation?: string;
  defaultModel?: string;
}

export const LoadingPage: React.FC<LoadingPageProps> = ({
  onCompleteNavigation,
  defaultModel = 'club-car',
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const model = searchParams.get('model') || defaultModel;
  const shouldLoop = searchParams.get('loop') === 'true';
  const durationParam = Number(searchParams.get('duration'));
  const duration = Number.isFinite(durationParam) && durationParam > 1 ? durationParam : 7.5;
  const pRaw = searchParams.get('p');
  const pNum = pRaw !== null ? Number(pRaw) : NaN;
  const controlledProgress = Number.isFinite(pNum) ? Math.max(0, Math.min(100, pNum)) : undefined;

  const handleComplete = () => {
    if (shouldLoop || controlledProgress !== undefined) return;
    navigate(onCompleteNavigation || `/product/${model}`);
  };

  return (
    <ExperienceLoadingScreen
      duration={duration}
      isOverlay={false}
      allowSkip={true}
      loop={shouldLoop}
      controlledProgress={controlledProgress}
      onComplete={handleComplete}
    />
  );
};

export default LoadingPage;
