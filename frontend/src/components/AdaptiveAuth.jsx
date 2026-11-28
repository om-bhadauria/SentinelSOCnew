// frontend/src/components/AdaptiveAuth.jsx
import React from 'react';
import { AdaptiveAuthTab } from '../pages/RiskPage';
import useStore from '../store/useStore';

const AdaptiveAuth = () => {
  const requireMfa = useStore((state) => state.requireMfa);

  return (
    <div className="h-full">
      <AdaptiveAuthTab requireMfa={requireMfa} />
    </div>
  );
};

export default AdaptiveAuth;
