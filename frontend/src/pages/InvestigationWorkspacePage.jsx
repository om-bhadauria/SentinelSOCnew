import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Search, Filter, X, ChevronDown, ChevronRight, ChevronLeft,
  AlertTriangle, ShieldCheck, Clock, User, Server, Download,
  RefreshCw, Loader2, FileText, Link2, Eye, ExternalLink,
  Trash2, Edit, Flag, ArrowLeft, ArrowRight, Layers, Target,
  Network, Zap, Calendar, Tag, Globe, Shield, Activity,
  Plus, Minus, Check, X as XIcon, Star, BookOpen,
  Terminal, Hash, Key, BarChart2, PieChart, TrendingUp,
  MessageSquare, Paperclip, FolderOpen, AlertCircle,
  CheckCircle, PauseCircle, PlayCircle, SkipForward,
  Lock, Unlock, ShieldAlert, Zap as ZapIcon,
  Users, LayoutDashboard, Settings, History, Brain,
  Mail
} from 'lucide-react';
import {
  Table, TableHeader, TableBody, TableRow, TableHead,
  TableCell, TableEmpty, TableSkeleton
} from '../shared/ui/Table';
import { Badge } from '../shared/ui/Badge';
import { Button } from '../shared/ui/Button';
import { Input } from '../shared/ui/Input';
import { Dropdown } from '../shared/ui/Dropdown';
import { Skeleton } from '../shared/ui/Skeleton';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../shared/ui/Card';
import { Tabs, TabList, Tab, TabPanel } from '../shared/ui/Tabs';
import { ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalAction } from '../shared/ui/Modal';
import { Progress } from '../shared/ui/Progress';
import { KPICard } from '../shared/ui/KPICard';
import { ConnectionStatus } from '../shared/ui/ConnectionStatus';
import { useSocket } from '../hooks/useSocket';
import { useIncident, useIncidentActions, useIncidentTimeline, useIncidentEvidence, useIncidentInvestigationStats, useAlerts, usePlaybooks, usePlaybookExecution, usePlaybookExecutions, useResponseRequests } from '../hooks/useIncidents';

const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open', variant: 'critical' },
  { value: 'IN_PROGRESS', label: 'In Progress', variant: 'warning' },
  { value: 'INVESTIGATING', label: 'Investigating', variant: 'info' },
  { value: 'CONTAINED', label: 'Contained', variant: 'success' },
  { value: 'RESOLVED', label: 'Resolved', variant: 'success' },
  { value: 'CLOSED', label: 'Closed', variant: 'neutral' },
  { value: 'ESCALATED', label: 'Escalated', variant: 'danger' },
];

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];

const SEVERITY_OPTIONS = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

const EVIDENCE_TYPES = [
  { value: 'alert', label: 'Alert', icon: AlertTriangle },
  { value: 'indicator', label: 'Threat Indicator', icon: Target },
  { value: 'ip', label: 'IP Address', icon: Globe },
  { value: 'domain', label: 'Domain', icon: Globe },
  { value: 'url', label: 'URL', icon: Link2 },
  { value: 'hash', label: 'File Hash', icon: Hash },
  { value: 'device', label: 'Device', icon: Server },
  { value: 'user', label: 'User', icon: User },
  { value: 'log', label: 'Log Entry', icon: FileText },
  { value: 'attachment', label: 'Attachment', icon: Paperclip },
  { value: 'note', label: 'Analyst Note', icon: MessageSquare },
];

const RESPONSE_ACTIONS = [
  { value: 'block_login', label: 'Block User Login', icon: Lock, targetType: 'user', variant: 'danger' },
  { value: 'quarantine_device', label: 'Quarantine Device', icon: Server, targetType: 'device', variant: 'danger' },
  { value: 'revoke_tokens', label: 'Revoke Session Tokens', icon: Key, targetType: 'user', variant: 'danger' },
  { value: 'send_admin_notification', label: 'Send Admin Notification', icon: AlertCircle, targetType: 'user', variant: 'warning' },
  { value: 'warn_user', label: 'Warn User', icon: MessageSquare, targetType: 'user', variant: 'warning' },
  { value: 'notify_email', label: 'Send Email Notification', icon: Mail, targetType: 'user', variant: 'info' },
  { value: 'log_event', label: 'Log Investigation Event', icon: FileText, targetType: 'log', variant: 'info' },
  { value: 'escalate', label: 'Escalate Incident', icon: TrendingUp, targetType: 'incident', variant: 'danger' },
  { value: 'contain', label: 'Contain Threat', icon: Shield, targetType: 'incident', variant: 'success' },
];

const formatTimestamp = (timestamp) => {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatRelativeTime = (timestamp) => {
  if (!timestamp) return '—';
  const diff = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
};

const getSeverityVariant = (severity) => {
  switch (severity?.toLowerCase()) {
    case 'critical': return 'critical';
    case 'high': return 'high';
    case 'medium': return 'medium';
    case 'low': return 'low';
    default: return 'medium';
  }
};

const getStatusVariant = (status) => {
  switch (status) {
    case 'OPEN': return 'critical';
    case 'IN_PROGRESS': return 'warning';
    case 'INVESTIGATING': return 'info';
    case 'CONTAINED': return 'success';
    case 'RESOLVED': return 'success';
    case 'CLOSED': return 'neutral';
    case 'ESCALATED': return 'danger';
    default: return 'medium';
  }
};

const InvestigationWorkspacePage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { connected, reconnecting, connectionError } = useSocket();

  const [activeTab, setActiveTab] = useState('overview');
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [selectedResponseAction, setSelectedResponseAction] = useState(null);
  const [responseTarget, setResponseTarget] = useState('');
  const [responseReason, setResponseReason] = useState('');
  const [evidenceForm, setEvidenceForm] = useState({ evidence_type: '', evidence_value: '', source: '', description: '', metadata: {} });

  const { incident, loading: incidentLoading, error: incidentError, refetch: refetchIncident } = useIncident(id);
  const { timeline, loading: timelineLoading, refetch: refetchTimeline } = useIncidentTimeline(id);
  const { evidence, loading: evidenceLoading, addEvidence: addEvidenceHook } = useIncidentEvidence(id);
  const { stats: investigationStats, loading: statsLoading, refetch: refetchStats } = useIncidentInvestigationStats(id);
  const { alerts, loading: alertsLoading, refetch: refetchAlerts } = useAlerts();
  const { playbooks, loading: playbooksLoading } = usePlaybooks({ is_active: 'true' });
  const { execution: playbookExecution, startExecution, executeStep } = usePlaybookExecution(null, id);
  const { executions: playbookExecutions } = usePlaybookExecutions({ incidentId: id });
  const { requests: responseRequests, createRequest, approveRequest, rejectRequest, executeRequest } = useResponseRequests({ incidentId: id });
  const { updateStatus, updatePriority, resolveIncident, closeIncident, addNote, loading: actionLoading } = useIncidentActions();

  useEffect(() => {
    if (id) {
      refetchIncident();
      refetchTimeline();
      refetchStats();
      refetchAlerts();
    }
  }, [id, refetchIncident, refetchTimeline, refetchStats, refetchAlerts]);

  const incidentAlerts = useMemo(() => {
    if (!incident?.alert_ids || !alerts.length) return [];
    return alerts.filter(a => incident.alert_ids.includes(a.id));
  }, [incident, alerts]);

  const handleAddNote = async () => {
    if (!newNote.trim()) return;
    try {
      await addNote(id, newNote.trim(), 'Current Analyst');
      setNewNote('');
      setIsEditingNote(false);
      refetchIncident();
      refetchTimeline();
    } catch (err) {
      console.error('Failed to add note:', err);
    }
  };

  const handleAddEvidence = async () => {
    if (!evidenceForm.evidence_type || !evidenceForm.evidence_value.trim()) return;
    try {
      await addEvidenceHook({
        evidence_type: evidenceForm.evidence_type,
        evidence_value: evidenceForm.evidence_value.trim(),
        source: evidenceForm.source || 'analyst',
        description: evidenceForm.description || '',
        metadata: evidenceForm.metadata || {},
      });
      setEvidenceForm({ evidence_type: '', evidence_value: '', source: '', description: '', metadata: {} });
      setShowEvidenceModal(false);
      refetchIncident();
      refetchStats();
    } catch (err) {
      console.error('Failed to add evidence:', err);
    }
  };

  const handleCreateResponseRequest = async () => {
    if (!selectedResponseAction || !responseTarget.trim() || !responseReason.trim()) return;
    try {
      await createRequest({
        incidentId: id,
        actionType: selectedResponseAction.value,
        targetIdentifier: responseTarget.trim(),
        targetType: selectedResponseAction.targetType,
        reason: responseReason.trim(),
      });
      setSelectedResponseAction(null);
      setResponseTarget('');
      setResponseReason('');
      setShowResponseModal(false);
    } catch (err) {
      console.error('Failed to create response request:', err);
    }
  };

  const handleStartPlaybook = async (playbook) => {
    try {
      const result = await startExecution(playbook.id, id);
      if (result.success) {
        // Playbook execution started successfully
      }
    } catch (err) {
      console.error('Failed to start playbook:', err);
    }
  };

  const handleExecutePlaybookStep = async (stepIndex, stepResult) => {
    if (!playbookExecution) return;
    try {
      await executeStep(stepIndex, stepResult);
    } catch (err) {
      console.error('Failed to execute step:', err);
    }
  };

  const handleApproveResponse = async (requestId) => {
    try {
      await approveRequest(requestId);
    } catch (err) {
      console.error('Failed to approve:', err);
    }
  };

  const handleRejectResponse = async (requestId) => {
    try {
      await rejectRequest(requestId);
    } catch (err) {
      console.error('Failed to reject:', err);
    }
  };

  const handleExecuteResponse = async (requestId) => {
    try {
      await executeRequest(requestId);
    } catch (err) {
      console.error('Failed to execute:', err);
    }
  };

  const handleStatusChange = async (status) => {
    try {
      await updateStatus(id, status);
      refetchIncident();
      refetchTimeline();
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const handlePriorityChange = async (priority) => {
    try {
      await updatePriority(id, priority);
      refetchIncident();
    } catch (err) {
      console.error('Failed to update priority:', err);
    }
  };

  const handleResolve = async () => {
    const summary = prompt('Enter resolution summary:');
    if (!summary) return;
    const reason = prompt('Enter closure reason (optional):');
    try {
      await resolveIncident(id, summary, reason || '');
      refetchIncident();
      refetchTimeline();
      refetchStats();
    } catch (err) {
      console.error('Failed to resolve:', err);
    }
  };

  const handleClose = async () => {
    const reason = prompt('Enter closure reason:');
    if (!reason) return;
    try {
      await closeIncident(id, reason);
      refetchIncident();
      refetchTimeline();
      refetchStats();
    } catch (err) {
      console.error('Failed to close:', err);
    }
  };

  if (incidentLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <Loader2 size={32} className="animate-spin text-accent" />
        <p className="mt-2 text-textMuted">Loading investigation...</p>
      </div>
    );
  }

  if (incidentError || !incident) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-textMuted gap-4">
        <AlertTriangle size={48} className="text-danger/50" />
        <p className="text-lg">Failed to load investigation</p>
        <p className="text-sm">{incidentError || 'Incident not found'}</p>
        <Button variant="secondary" onClick={() => navigate('/incidents')}>Back to Incidents</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 h-full pb-8">
      <div className="command-hero relative overflow-hidden rounded-lg border border-panel-border bg-[#090d13] p-5 md:p-6">
        <div className="relative z-10 grid gap-5 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.18em] border-accent/40 bg-accent/10 text-accent">
                <Layers size={14} />
                Investigation Workspace
              </span>
              <ConnectionStatus connected={connected} reconnecting={reconnecting} connectionError={connectionError} />
            </div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold leading-tight text-white md:text-3xl truncate">
                {incident.title}
              </h1>
              <Badge variant={getSeverityVariant(incident.severity)} size="sm" dot>
                {incident.severity}
              </Badge>
              <Badge variant={getStatusVariant(incident.status)} size="sm" dot>
                {incident.status}
              </Badge>
              {incident.priority && (
                <Badge variant="warning" size="sm" dot>
                  P{incident.priority}
                </Badge>
              )}
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-textMuted font-mono">{incident.id}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KPICard
              icon={<AlertTriangle size={18} />}
              title="Related Alerts"
              value={incidentAlerts.length}
              trend={`${incident.alert_ids?.length || 0} total`}
              trendDirection="neutral"
              variant="danger"
              staggerDelay={0}
              loading={alertsLoading}
            />
            <KPICard
              icon={<Paperclip size={18} />}
              title="Evidence Items"
              value={evidence.length}
              trend={`${investigationStats?.evidenceCount || 0} total`}
              trendDirection="neutral"
              variant="warning"
              staggerDelay={80}
              loading={evidenceLoading}
            />
            <KPICard
              icon={<MessageSquare size={18} />}
              title="Investigation Notes"
              value={incident.notes?.length || 0}
              trend="Analyst entries"
              trendDirection="neutral"
              variant="info"
              staggerDelay={160}
              loading={false}
            />
            <KPICard
              icon={<History size={18} />}
              title="Timeline Events"
              value={investigationStats?.timelineEventCount || 0}
              trend={`${investigationStats?.daysSinceCreated || 0} days old`}
              trendDirection="neutral"
              variant="success"
              staggerDelay={240}
              loading={statsLoading}
            />
          </div>
        </div>
      </div>

      <Tabs defaultValue={activeTab} onChange={setActiveTab} variant="enclosed" className="border-b border-border-subtle">
        <TabList>
          <Tab value="overview">Overview</Tab>
          <Tab value="timeline">Timeline ({timeline.length})</Tab>
          <Tab value="evidence">Evidence ({evidence.length})</Tab>
          <Tab value="alerts">Alerts ({incidentAlerts.length})</Tab>
          <Tab value="threat-intel">Threat Intel</Tab>
          <Tab value="playbooks">Playbooks ({playbookExecutions.length})</Tab>
          <Tab value="response">Response ({responseRequests.length})</Tab>
          <Tab value="notes">Notes ({incident.notes?.length || 0})</Tab>
          <Tab value="audit">Audit Trail</Tab>
        </TabList>

        <div className="flex-1 overflow-hidden">
          <TabPanel value="overview" className="p-4 space-y-4 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <DetailField label="Incident ID">
                <span className="font-mono text-sm text-white">{incident.id}</span>
              </DetailField>
              <DetailField label="Created">
                <span className="text-sm font-mono text-textMuted">{formatTimestamp(incident.timestamp)}</span>
              </DetailField>
              <DetailField label="Target User">
                <span className="font-mono text-sm text-white">{incident.user}</span>
              </DetailField>
              <DetailField label="System">
                <span className="text-sm text-gray-300">{incident.system || 'Unknown'}</span>
              </DetailField>
              <DetailField label="Assigned To">
                <span className="text-sm text-gray-300">{incident.assignedTo || 'Unassigned'}</span>
              </DetailField>
              <DetailField label="Score">
                <span className="font-mono text-xs font-bold text-white">{incident.score}</span>
              </DetailField>
              <DetailField label="Priority">
                <Badge variant={incident.priority?.toLowerCase()} dot className="capitalize">
                  {incident.priority || 'Not Set'}
                </Badge>
              </DetailField>
              <DetailField label="Entities">
                <span className="text-sm text-gray-300">{incident.entities?.join(', ') || 'None'}</span>
              </DetailField>
            </div>

            <div className="border-t border-border-subtle pt-4 space-y-3">
              <DetailField label="Description">
                <p className="text-sm text-gray-300 whitespace-pre-wrap">{incident.description || 'No description provided'}</p>
              </DetailField>
              <DetailField label="Recommended Actions">
                <div className="flex flex-wrap gap-2">
                  {incident.recommended_actions?.map((action, i) => (
                    <Badge key={i} variant="medium" size="xs" className="text-base font-normal">
                      {action}
                    </Badge>
                  ))}
                </div>
              </DetailField>
              <DetailField label="MITRE ATT&CK Tactics">
                <div className="flex flex-wrap gap-2">
                  {incident.tactics?.map((tactic, i) => (
                    <Badge key={i} variant="medium" size="xs" className="text-base font-normal">
                      {tactic}
                    </Badge>
                  ))}
                </div>
              </DetailField>
            </div>

            <div className="flex flex-wrap gap-3 pt-4 border-t border-border-subtle">
              <Button variant="secondary" size="sm" leftIcon={<ChevronLeft size={14} />} onClick={() => navigate('/incidents')}>
                Back to List
              </Button>
              <Dropdown
                placeholder="Change Status"
                value={incident.status}
                items={STATUS_OPTIONS.map(s => ({ value: s.value, label: s.label, icon: <Badge variant={s.variant} size="xs" dot>{s.label}</Badge> }))}
                onChange={(value) => handleStatusChange(value)}
                searchable={false}
              />
              <Dropdown
                placeholder="Change Priority"
                value={incident.priority}
                items={PRIORITY_OPTIONS.map(p => ({ value: p.value, label: p.label }))}
                onChange={(value) => handlePriorityChange(value)}
                searchable={false}
              />
              <Button variant="success" size="sm" leftIcon={<CheckCircle size={14} />} onClick={handleResolve} disabled={incident.status === 'RESOLVED' || incident.status === 'CLOSED' || actionLoading}>
                Resolve
              </Button>
              <Button variant="secondary" size="sm" leftIcon={<Lock size={14} />} onClick={handleClose} disabled={incident.status === 'CLOSED' || actionLoading}>
                Close
              </Button>
            </div>
          </TabPanel>

          <TabPanel value="timeline" className="p-4 animate-fade-in">
            <TimelineView timeline={timeline} loading={timelineLoading} />
          </TabPanel>

          <TabPanel value="evidence" className="p-4 animate-fade-in">
            <EvidenceView
              evidence={evidence}
              loading={evidenceLoading}
              onAddEvidence={() => setShowEvidenceModal(true)}
              evidenceTypes={EVIDENCE_TYPES}
              evidenceForm={evidenceForm}
              setEvidenceForm={setEvidenceForm}
              handleAddEvidence={handleAddEvidence}
              showEvidenceModal={showEvidenceModal}
              setShowEvidenceModal={setShowEvidenceModal}
            />
          </TabPanel>

          <TabPanel value="alerts" className="p-4 animate-fade-in">
            <AlertsView alerts={incidentAlerts} loading={alertsLoading} />
          </TabPanel>

          <TabPanel value="threat-intel" className="p-4 animate-fade-in">
            <ThreatIntelView />
          </TabPanel>

          <TabPanel value="playbooks" className="p-4 animate-fade-in">
            <PlaybooksView
              playbooks={playbooks}
              playbookExecutions={playbookExecutions}
              playbookExecution={playbookExecution}
              playbooksLoading={playbooksLoading}
              incident={incident}
              onStartPlaybook={handleStartPlaybook}
              onExecuteStep={handleExecutePlaybookStep}
            />
          </TabPanel>

          <TabPanel value="response" className="p-4 animate-fade-in">
            <ResponseView
              responseRequests={responseRequests}
              incident={incident}
              responseActions={RESPONSE_ACTIONS}
              onCreateRequest={() => setShowResponseModal(true)}
              onApprove={handleApproveResponse}
              onReject={handleRejectResponse}
              onExecute={handleExecuteResponse}
              showResponseModal={showResponseModal}
              setShowResponseModal={setShowResponseModal}
              selectedResponseAction={selectedResponseAction}
              setSelectedResponseAction={setSelectedResponseAction}
              responseTarget={responseTarget}
              setResponseTarget={setResponseTarget}
              responseReason={responseReason}
              setResponseReason={setResponseReason}
              handleCreateResponseRequest={handleCreateResponseRequest}
            />
          </TabPanel>

          <TabPanel value="notes" className="p-4 animate-fade-in">
            <NotesView
              incident={incident}
              isEditingNote={isEditingNote}
              setIsEditingNote={setIsEditingNote}
              newNote={newNote}
              setNewNote={setNewNote}
              handleAddNote={handleAddNote}
            />
          </TabPanel>

          <TabPanel value="audit" className="p-4 animate-fade-in">
            <AuditTrailView />
          </TabPanel>
        </div>
      </Tabs>
    </div>
  );
};

const DetailField = ({ label, children }) => (
  <div className="bg-black/30 border border-white/5 rounded-lg p-4">
    <p className="text-[10px] font-bold uppercase tracking-wider text-textMuted mb-1">{label}</p>
    <div>{children}</div>
  </div>
);

const TimelineView = ({ timeline, loading }) => {
  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;
  }

  if (timeline.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
        <Activity size={32} className="text-accent/30" />
        <p className="text-sm">No timeline events for this investigation</p>
        <p className="text-xs text-textDim">Events will appear as the investigation progresses</p>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-panel-border/50" />
      {timeline.map((event, idx) => (
        <div key={event.id} className="relative pl-14 mb-6 animate-slide-in" style={{ animationDelay: `${idx * 80}ms` }}>
          <div className={`absolute left-[2px] w-8 h-8 rounded-full bg-darkBg border-2 flex items-center justify-center ${
            event.severity === 'CRITICAL' ? 'border-danger' :
            event.severity === 'HIGH' ? 'border-[#ff4d4d]' :
            event.severity === 'MEDIUM' ? 'border-warning' : 'border-accent'
          }`}>
            <div className={`w-2.5 h-2.5 rounded-full ${
              event.severity === 'CRITICAL' ? 'bg-danger' :
              event.severity === 'HIGH' ? 'bg-[#ff4d4d]' :
              event.severity === 'MEDIUM' ? 'bg-warning' : 'bg-accent'
            }`} />
          </div>
          <div className="bg-panel border border-[#ffffff10] rounded-lg p-3 hover:bg-white/5 transition-colors">
            <div className="flex justify-between items-center mb-1">
              <h4 className={`text-sm font-semibold uppercase ${event.severity === 'CRITICAL' ? 'text-danger' : 'text-white'}`}>
                {event.type?.replace(/_/g, ' ') || 'Event'}
              </h4>
              <span className="text-[10px] text-gray-500 font-mono">{formatTimestamp(event.timestamp)}</span>
            </div>
            <p className="text-xs text-gray-400 font-mono mt-1">{event.description || 'No description'}</p>
            <div className="mt-2 flex items-center gap-2 text-xs text-textMuted">
              <span className="flex items-center gap-1"><User size={10} /> {event.author || event.user || 'System'}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const EvidenceView = ({
  evidence, loading, onAddEvidence, evidenceTypes, evidenceForm,
  setEvidenceForm, handleAddEvidence, showEvidenceModal, setShowEvidenceModal
}) => {
  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-white">Evidence Items</h3>
        <Button variant="secondary" size="sm" leftIcon={<Plus size={14} />} onClick={onAddEvidence}>
          Add Evidence
        </Button>
      </div>

      {evidence.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
          <Paperclip size={32} className="text-accent/30" />
          <p className="text-sm">No evidence collected yet</p>
          <p className="text-xs text-textDim">Add evidence to build your investigation case</p>
        </div>
      ) : (
        <Table density="comfortable" striped>
          <TableHeader>
            <TableRow>
              <TableHead align="left" className="w-24">Type</TableHead>
              <TableHead align="left">Value</TableHead>
              <TableHead align="left" className="w-32">Source</TableHead>
              <TableHead align="left" className="w-40">Added By</TableHead>
              <TableHead align="left" className="w-36">Timestamp</TableHead>
              <TableHead align="left">Description</TableHead>
              <TableHead align="right" className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {evidence.map((item) => {
              const typeInfo = evidenceTypes.find(t => t.value === item.evidence_type);
              const TypeIcon = typeInfo?.icon || FileText;
              return (
                <TableRow key={item.id}>
                  <TableCell align="left">
                    <span className="flex items-center gap-2 text-xs font-mono text-textMuted capitalize">
                      <TypeIcon size={12} className="text-accent" />
                      {item.evidence_type}
                    </span>
                  </TableCell>
                  <TableCell align="left" className="font-mono text-sm text-white truncate max-w-[200px]">
                    {item.evidence_value}
                  </TableCell>
                  <TableCell align="left" className="text-xs text-textMuted">{item.source}</TableCell>
                  <TableCell align="left" className="text-xs font-mono text-textMuted">{item.added_by}</TableCell>
                  <TableCell align="left" className="text-xs font-mono text-textMuted">{formatRelativeTime(item.added_at)}</TableCell>
                  <TableCell align="left" className="text-xs text-gray-400 truncate max-w-[200px]">{item.description || '—'}</TableCell>
                  <TableCell align="right">
                    <Button variant="ghost" size="icon" aria-label="View evidence details">
                      <Eye size={14} />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {showEvidenceModal && (
        <ModalOverlay onClose={() => setShowEvidenceModal(false)}>
          <ModalContent className="max-w-md">
            <ModalHeader>
              <h3 className="font-semibold text-white">Add Evidence</h3>
            </ModalHeader>
            <ModalBody className="space-y-4">
              <Dropdown
                placeholder="Evidence Type"
                value={evidenceForm.evidence_type}
                items={evidenceTypes.map(t => ({ value: t.value, label: t.label }))}
                onChange={(value) => setEvidenceForm(prev => ({ ...prev, evidence_type: value }))}
                searchable={false}
              />
              <Input
                placeholder="Evidence Value (IP, hash, URL, etc.)"
                value={evidenceForm.evidence_value}
                onChange={(e) => setEvidenceForm(prev => ({ ...prev, evidence_value: e.target.value }))}
              />
              <Input
                placeholder="Source (e.g., virustotal, analyst, automated)"
                value={evidenceForm.source}
                onChange={(e) => setEvidenceForm(prev => ({ ...prev, source: e.target.value }))}
              />
              <Input
                placeholder="Description (optional)"
                value={evidenceForm.description}
                onChange={(e) => setEvidenceForm(prev => ({ ...prev, description: e.target.value }))}
              />
            </ModalBody>
            <ModalFooter>
              <ModalAction onClick={() => setShowEvidenceModal(false)} variant="secondary">Cancel</ModalAction>
              <ModalAction onClick={handleAddEvidence} variant="primary" disabled={!evidenceForm.evidence_type || !evidenceForm.evidence_value.trim()}>
                Add Evidence
              </ModalAction>
            </ModalFooter>
          </ModalContent>
        </ModalOverlay>
      )}
    </div>
  );
};

const AlertsView = ({ alerts, loading }) => {
  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;
  }

  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
        <AlertTriangle size={32} className="text-accent/30" />
        <p className="text-sm">No related alerts found</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {alerts.map((alert) => (
        <div key={alert.id} className="rounded-lg border border-white/10 bg-black/25 p-3 hover:bg-white/5 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant={alert.severity?.toLowerCase()} size="xs" dot className="capitalize">{alert.severity}</Badge>
                <h4 className="font-semibold text-white">{alert.title}</h4>
              </div>
              <p className="text-xs text-textMuted font-mono">{formatTimestamp(alert.created_at)}</p>
            </div>
            <Button variant="ghost" size="xs" onClick={() => {}}>View Details</Button>
          </div>
          <p className="mt-2 text-sm text-gray-300 font-mono">{alert.description || alert.recommendedResponse}</p>
        </div>
      ))}
    </div>
  );
};

const ThreatIntelView = () => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white">Threat Intelligence Context</h3>
        <Badge variant="info" size="sm" dot>From Phase 11 Integration</Badge>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h4 className="font-medium text-white mb-2 flex items-center gap-2"><Target size={16} className="text-accent" /> Related Indicators</h4>
          <p className="text-sm text-textMuted">Threat intelligence indicators matching this incident will appear here</p>
        </div>
        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h4 className="font-medium text-white mb-2 flex items-center gap-2"><ShieldAlert size={16} className="text-warning" /> Threat Matches</h4>
          <p className="text-sm text-textMuted">Any threat intelligence matches from detection engine</p>
        </div>
        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h4 className="font-medium text-white mb-2 flex items-center gap-2"><ZapIcon size={16} className="text-blue-400" /> Enrichment Status</h4>
          <p className="text-sm text-textMuted">VirusTotal and other provider enrichment results</p>
        </div>
      </div>
    </div>
  );
};

const PlaybooksView = ({
  playbooks, playbookExecutions, playbookExecution,
  playbooksLoading, incident, onStartPlaybook, onExecuteStep
}) => {
  const applicablePlaybooks = playbooks.filter(p => 
    !p.applicable_severities?.length || p.applicable_severities.includes(incident.severity)
  );

  if (playbooksLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-white">Response Playbooks</h3>
        <Badge variant="info" size="sm" dot>{applicablePlaybooks.length} applicable</Badge>
      </div>

      {playbookExecution && (
        <div className="mb-4 p-4 bg-blue-900/20 border border-blue-500/30 rounded-lg">
          <h4 className="font-semibold text-blue-400 mb-2">Active Playbook Execution</h4>
          <div className="space-y-2">
            {playbookExecution.steps?.map((step, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 bg-black/30 rounded">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-panel border border-white/10 flex items-center justify-center text-xs font-bold">
                    {idx + 1}
                  </span>
                  <span className="text-sm font-medium">{step.description || step.action}</span>
                </div>
                <Button 
                  variant={idx <= (playbookExecution.current_step || 0) ? 'success' : 'secondary'} 
                  size="xs" 
                  onClick={() => onExecuteStep(idx, { completed: true })} 
                  disabled={idx > (playbookExecution.current_step || 0)}
                >
                  {idx < (playbookExecution.current_step || 0) ? <CheckCircle size={12} /> : idx === (playbookExecution.current_step || 0) ? <PlayCircle size={12} /> : <SkipForward size={12} />}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {applicablePlaybooks.map((playbook) => (
          <div key={playbook.id} className="bg-black/30 border border-white/5 rounded-lg p-4 hover:bg-white/5 transition-colors">
            <div className="flex items-start justify-between mb-2">
              <h4 className="font-semibold text-white">{playbook.name}</h4>
              <Badge variant={playbook.risk_level} size="xs">{playbook.risk_level}</Badge>
            </div>
            <p className="text-xs text-textMuted mb-3">{playbook.description}</p>
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="medium" size="xs">{playbook.category}</Badge>
              <Badge variant="info" size="xs">{playbook.execution_mode}</Badge>
              <Badge variant="medium" size="xs">{playbook.steps?.length || 0} steps</Badge>
            </div>
            <Button 
              variant="primary" 
              size="sm" 
              className="w-full" 
              leftIcon={<PlayCircle size={14} />}
              onClick={() => onStartPlaybook(playbook)}
            >
              Start Execution
            </Button>
          </div>
        ))}
      </div>

      {playbookExecutions.length > 0 && (
        <div className="mt-8 border-t border-border-subtle pt-4">
          <h4 className="font-semibold text-white mb-3">Execution History</h4>
          <Table density="comfortable" striped>
            <TableHeader>
              <TableRow>
                <TableHead align="left">Playbook</TableHead>
                <TableHead align="left" className="w-24">Status</TableHead>
                <TableHead align="left" className="w-36">Started</TableHead>
                <TableHead align="left" className="w-36">Completed</TableHead>
                <TableHead align="left" className="w-24">Mode</TableHead>
                <TableHead align="right" className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {playbookExecutions.map((exec) => (
                <TableRow key={exec.id}>
                  <TableCell align="left" className="font-medium">{exec.playbook_id}</TableCell>
                  <TableCell align="left">
                    <Badge variant={exec.status === 'completed' ? 'success' : exec.status === 'failed' ? 'critical' : 'warning'} size="xs" dot>
                      {exec.status}
                    </Badge>
                  </TableCell>
                  <TableCell align="left" className="text-xs font-mono text-textMuted">{formatRelativeTime(exec.started_at)}</TableCell>
                  <TableCell align="left" className="text-xs font-mono text-textMuted">{exec.completed_at ? formatRelativeTime(exec.completed_at) : '—'}</TableCell>
                  <TableCell align="left" className="text-xs text-textMuted">{exec.is_dry_run ? 'Dry Run' : 'Live'}</TableCell>
                  <TableCell align="right">
                    <Button variant="ghost" size="xs">View</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

const ResponseView = ({
  responseRequests, responseActions,
  onCreateRequest, onApprove, onReject, onExecute,
  showResponseModal, setShowResponseModal,
  selectedResponseAction, setSelectedResponseAction,
  responseTarget, setResponseTarget,
  responseReason, setResponseReason,
  handleCreateResponseRequest
}) => {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-white">Response Actions</h3>
        <Button variant="secondary" size="sm" leftIcon={<Plus size={14} />} onClick={onCreateRequest}>
          Request Action
        </Button>
      </div>

      {responseRequests.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
          <Shield size={32} className="text-accent/30" />
          <p className="text-sm">No response actions requested</p>
          <p className="text-xs text-textDim">Request response actions for approval and execution</p>
        </div>
      ) : (
        <Table density="comfortable" striped>
          <TableHeader>
            <TableRow>
              <TableHead align="left">Action</TableHead>
              <TableHead align="left" className="w-32">Target</TableHead>
              <TableHead align="left" className="w-24">Status</TableHead>
              <TableHead align="left" className="w-36">Requested By</TableHead>
              <TableHead align="left" className="w-36">Requested At</TableHead>
              <TableHead align="right" className="w-40">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {responseRequests.map((req) => (
              <TableRow key={req.id}>
                <TableCell align="left">
                  <span className="flex items-center gap-2 text-xs font-mono text-textMuted capitalize">
                    {req.action_type}
                  </span>
                </TableCell>
                <TableCell align="left" className="font-mono text-sm text-white truncate max-w-[120px]">
                  {req.target_identifier}
                </TableCell>
                <TableCell align="left">
                  <Badge variant={req.status === 'executed' ? 'success' : req.status === 'approved' ? 'info' : req.status === 'rejected' ? 'danger' : req.status === 'failed' ? 'critical' : 'warning'} size="xs" dot>
                    {req.status}
                  </Badge>
                </TableCell>
                <TableCell align="left" className="text-xs text-textMuted">{req.requested_by}</TableCell>
                <TableCell align="left" className="text-xs font-mono text-textMuted">{formatRelativeTime(req.created_at)}</TableCell>
                <TableCell align="right">
                  <div className="flex items-center justify-end gap-1">
                    {req.status === 'pending' && (
                      <>
                        <Button variant="success" size="xs" onClick={() => onApprove(req.id)}>Approve</Button>
                        <Button variant="danger" size="xs" onClick={() => onReject(req.id)}>Reject</Button>
                      </>
                    )}
                    {req.status === 'approved' && req.is_dry_run && (
                      <Button variant="primary" size="xs" onClick={() => onExecute(req.id)}>Execute</Button>
                    )}
                    {req.status === 'executed' && (
                      <Button variant="ghost" size="xs" onClick={() => {}}>View Result</Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {showResponseModal && (
        <ModalOverlay onClose={() => setShowResponseModal(false)}>
          <ModalContent className="max-w-md">
            <ModalHeader>
              <h3 className="font-semibold text-white">Request Response Action</h3>
            </ModalHeader>
            <ModalBody className="space-y-4">
              <Dropdown
                placeholder="Select Action"
                value={selectedResponseAction?.value}
                items={responseActions.map(a => ({ value: a.value, label: a.label }))}
                onChange={(value) => {
                  const action = responseActions.find(a => a.value === value);
                  setSelectedResponseAction(action);
                }}
                searchable={false}
              />
              <Input
                placeholder="Target Identifier (user ID, device ID, IP, etc.)"
                value={responseTarget}
                onChange={(e) => setResponseTarget(e.target.value)}
              />
              <Input
                placeholder="Reason for this action"
                value={responseReason}
                onChange={(e) => setResponseReason(e.target.value)}
              />
              <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3">
                <p className="text-xs text-yellow-400 flex items-center gap-1">
                  <AlertCircle size={12} /> DRY_RUN mode is <strong>ENABLED</strong> - all actions will be simulated
                </p>
              </div>
            </ModalBody>
            <ModalFooter>
              <ModalAction onClick={() => { setShowResponseModal(false); setSelectedResponseAction(null); setResponseTarget(''); setResponseReason(''); }} variant="secondary">Cancel</ModalAction>
              <ModalAction onClick={handleCreateResponseRequest} variant="primary" disabled={!selectedResponseAction || !responseTarget.trim() || !responseReason.trim()}>
                Submit Request
              </ModalAction>
            </ModalFooter>
          </ModalContent>
        </ModalOverlay>
      )}
    </div>
  );
};

const NotesView = ({ incident, isEditingNote, setIsEditingNote, newNote, setNewNote, handleAddNote }) => {
  const notes = incident.notes || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white">Investigation Notes</h3>
        <Button variant="secondary" size="sm" leftIcon={<Plus size={14} />} onClick={() => setIsEditingNote(true)}>
          Add Note
        </Button>
      </div>

      {isEditingNote && (
        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <label className="block text-xs font-bold uppercase tracking-wider text-textMuted mb-2">New Investigation Note</label>
          <textarea
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            rows={4}
            className="w-full bg-surface-panel border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-accent resize-none"
            placeholder="Enter your investigation note..."
          />
          <div className="flex justify-end gap-2 mt-3">
            <Button variant="secondary" size="sm" onClick={() => { setIsEditingNote(false); setNewNote(''); }}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleAddNote} disabled={!newNote.trim()}>Add Note</Button>
          </div>
        </div>
      )}

      {notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
          <MessageSquare size={32} className="text-accent/30" />
          <p className="text-sm">No investigation notes yet</p>
          <p className="text-xs text-textDim">Add notes to document your analysis</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.slice().reverse().map((note) => (
            <div key={note.id} className="bg-black/30 border border-white/5 rounded-lg p-4">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-panel border border-white/10 flex items-center justify-center">
                    <User size={14} className="text-accent" />
                  </div>
                  <div>
                    <p className="font-medium text-white">{note.author}</p>
                    <p className="text-xs text-textMuted font-mono">{formatRelativeTime(note.timestamp)}</p>
                  </div>
                </div>
              </div>
              <p className="text-sm text-gray-300 whitespace-pre-wrap">{note.note}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AuditTrailView = () => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white">Investigation Audit Trail</h3>
        <Badge variant="info" size="sm" dot>From investigation_audit_events table</Badge>
      </div>
      <div className="bg-black/30 border border-white/5 rounded-lg p-4">
        <p className="text-sm text-textMuted">Audit trail events for this investigation will appear here.</p>
        <p className="text-xs text-textDim mt-1">Includes: status changes, assignments, evidence additions, playbook executions, response approvals.</p>
      </div>
    </div>
  );
};

export default InvestigationWorkspacePage;