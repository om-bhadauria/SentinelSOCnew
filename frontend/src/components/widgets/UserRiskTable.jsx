import React, { useMemo } from 'react';
import { Users, AlertOctagon, TrendingUp, ShieldAlert, ShieldCheck } from 'lucide-react';

const UserRiskTable = ({ userRisks = [] }) => {
  
  const activeUsers = useMemo(() => {
    return [...userRisks].sort((a, b) => b.riskScore - a.riskScore).slice(0, 5);
  }, [userRisks]);

  return (
    <div className="glass-panel p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold tracking-wide flex items-center gap-2">
          <Users size={20} className="text-warning" />
          User Risk Scoring
        </h2>
      </div>

      <div className="flex-1 overflow-auto custom-scrollbar">
        {userRisks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-textMuted gap-2">
            <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center">
              <svg className="w-5 h-5 text-accent/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 11a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-sm">No anomalous user activity detected.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[400px]">
            <thead>
              <tr className="text-[10px] text-textMuted tracking-wider uppercase border-b border-white/10">
                <th className="pb-2 font-medium">User / Account</th>
                <th className="pb-2 font-medium">Risk Score</th>
                <th className="pb-2 font-medium text-right">Rapid Action</th>
              </tr>
            </thead>
            <tbody>
              {activeUsers.map((u) => (
                <tr key={u.user} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="px-2 py-3">
                    <div className="flex flex-col">
                      <span className="font-medium text-white font-mono">{u.user}</span>
                      <span className="text-[10px] text-textMuted">Last seen: {new Date(u.lastActivity).toLocaleTimeString()}</span>
                    </div>
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-full bg-gray-700 rounded-full h-1.5 max-w-[80px]">
                        <div 
                          className={`h-1.5 rounded-full ${u.riskScore > 75 ? 'bg-danger' : u.riskScore > 50 ? 'bg-warning' : 'bg-accent'}`} 
                          style={{ width: `${u.riskScore}%` }}
                        ></div>
                      </div>
                      <span className={`font-mono text-xs font-bold ${u.riskScore > 75 ? 'text-danger' : u.riskScore > 50 ? 'text-warning' : 'text-accent'}`}>
                         {u.riskScore}
                       </span>
                       {u.riskScore > 50 && <svg className="w-4 h-4 text-danger" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 15l-6-6-6 6" /></svg>}
                     </div>
                  </td>
                  <td className="px-2 py-3 text-right">
                    <button 
                      onClick={() => { console.log('Require MFA for user:', u.user); }}
                      className="text-xs bg-black/40 border border-white/10 hover:border-accent hover:text-accent px-3 py-1.5 rounded transition-all uppercase font-semibold text-textMuted inline-flex items-center gap-1 focus:outline-none focus:ring-1 focus:ring-accent ml-auto"
                    >
                      {u.riskScore > 75 ? (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          Reset MFA
                        </>
                      ) : 'Verify'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default UserRiskTable;