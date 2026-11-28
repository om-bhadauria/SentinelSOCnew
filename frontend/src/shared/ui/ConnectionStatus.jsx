import React from 'react';
import { Wifi, WifiOff, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

export const ConnectionStatus = ({ connected, reconnecting, connectionError }) => {
  if (!connected && !reconnecting && !connectionError) {
    return null;
  }

  const getStatusConfig = () => {
    if (connected) {
      return {
        icon: <CheckCircle size={14} className="text-accent" />,
        text: 'Connected',
        className: 'text-accent',
        pulse: true,
      };
    }
    if (reconnecting) {
      return {
        icon: <Loader2 size={14} className="text-warning animate-spin" />,
        text: 'Reconnecting...',
        className: 'text-warning',
        pulse: false,
      };
    }
    if (connectionError) {
      return {
        icon: <AlertCircle size={14} className="text-danger" />,
        text: connectionError.length > 30 ? connectionError.substring(0, 30) + '...' : connectionError,
        className: 'text-danger',
        pulse: false,
      };
    }
    return {
      icon: <WifiOff size={14} className="text-textMuted" />,
      text: 'Disconnected',
      className: 'text-textMuted',
      pulse: false,
    };
  };

  const config = getStatusConfig();

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 transition-all duration-300">
      <span className={config.className}>
        {config.icon}
      </span>
      <span className={`text-xs font-mono ${config.className} ${config.pulse ? 'animate-pulse' : ''}`}>
        {config.text}
      </span>
    </div>
  );
};

export default ConnectionStatus;