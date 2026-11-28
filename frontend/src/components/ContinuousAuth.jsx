// frontend/src/components/ContinuousAuth.jsx
import React from 'react';
import { ContinuousAuthTab } from '../pages/RiskPage';
import useStore from '../store/useStore';

const ContinuousAuth = () => {
  const userRisks = useStore((state) => state.userRisks);
  const quarantineDevice = useStore((state) => state.quarantineDevice);
  const blockIp = useStore((state) => state.blockIp);
  const requireMfa = useStore((state) => state.requireMfa);

  return (
    <div className="h-full">
      <ContinuousAuthTab
        userRisks={userRisks}
        quarantineDevice={quarantineDevice}
        blockIp={blockIp}
        requireMfa={requireMfa}
      />
    </div>
  );
};

export default ContinuousAuth;
