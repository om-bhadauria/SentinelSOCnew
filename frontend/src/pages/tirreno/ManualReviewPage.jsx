import React from 'react';
import { ShieldAlert, ClipboardList } from 'lucide-react';
import ReviewQueuePanel from '../../components/widgets/ReviewQueuePanel';
import { PageShell } from '../../shared/ui';

const ManualReviewPage = () => (
  <PageShell icon={<ShieldAlert size={22} />} title="Manual Review" subtitle="Accounts and sessions waiting for analyst approval.">
    <div className="h-[640px]"><ReviewQueuePanel /></div>
  </PageShell>
);

export default ManualReviewPage;