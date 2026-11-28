import React from 'react';
import { Users, TrendingUp, ShieldAlert, ShieldCheck } from 'lucide-react';
import useStore from '../../store/useStore';
import { CollectionPage, MiniCard } from '../../shared/ui';

const UsersPage = () => {
  const userRisks = useStore((state) => state.userRisks);

  const getRiskLevel = (score) => {
    if (score >= 75) return { label: 'Critical', variant: 'critical', icon: ShieldAlert };
    if (score >= 50) return { label: 'High', variant: 'high', icon: TrendingUp };
    if (score >= 25) return { label: 'Medium', variant: 'medium', icon: TrendingUp };
    return { label: 'Low', variant: 'low', icon: ShieldCheck };
  };

  const rows = userRisks.map((user) => {
    const risk = getRiskLevel(user.riskScore);
    return [
      user.user,
      user.riskScore,
      new Date(user.lastActivity).toLocaleString(),
      risk.label,
      risk.variant,
    ];
  });

  return (
    <CollectionPage
      icon={<Users size={22} />}
      title="Users"
      subtitle="User entities, risk scores, and identity posture."
      columns={['User', 'Risk Score', 'Last Activity', 'Risk Level', 'Risk Variant']}
      rows={rows}
      searchPlaceholder="Search users by email or name"
    />
  );
};

export default UsersPage;