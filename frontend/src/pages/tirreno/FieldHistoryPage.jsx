import React from 'react';
import { FileClock } from 'lucide-react';
import AuditTrailPanel from '../../components/widgets/AuditTrailPanel';
import { PageShell } from '../../shared/ui';

const FieldHistoryPage = () => (
  <PageShell icon={<FileClock size={22} />} title="Field History" subtitle="Sensitive data changes with before/after values and actor context.">
    <div className="h-[640px]"><AuditTrailPanel /></div>
  </PageShell>
);

export default FieldHistoryPage;