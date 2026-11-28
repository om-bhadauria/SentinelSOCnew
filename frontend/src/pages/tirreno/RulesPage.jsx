import React, { useState } from 'react';
import { Network, ShieldCheck, Bot, Gauge, Plus, Edit, Trash2, Eye, Copy, X } from 'lucide-react';
import useStore from '../../store/useStore';
import RuleEnginePanel from '../../components/widgets/RuleEnginePanel';
import { PageShell, Badge, Button, MiniCard, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalAction, Input, Textarea } from '../../shared/ui';

const categories = ['Identity', 'Authentication', 'Automation', 'Product abuse', 'API', 'Geo risk', 'Fraud', 'Commerce', 'Workforce'];

const RulesPage = () => {
  const ruleStats = useStore((state) => state.ruleStats);
  const rules = ruleStats.length ? ruleStats : [
    { name: 'Account takeover', hits: 0, risk: 0, category: 'Identity', enabled: true, logic: 'login_failed > 5 in 5m AND new_device' },
    { name: 'Credential stuffing', hits: 0, risk: 0, category: 'Authentication', enabled: true, logic: 'login_failed > 20 in 1h FROM same_asn' },
    { name: 'Bot detection', hits: 0, risk: 0, category: 'Automation', enabled: true, logic: 'request_rate > 100/min AND no_mouse_movement' },
    { name: 'API protection', hits: 0, risk: 0, category: 'Product abuse', enabled: true, logic: 'api_error_rate > 50% AND unusual_endpoint_sequence' },
  ];

  const [showModal, setShowModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [formData, setFormData] = useState({ name: '', category: 'Identity', logic: '', risk: 50, enabled: true });

  const openCreateModal = () => {
    setEditingRule(null);
    setFormData({ name: '', category: 'Identity', logic: '', risk: 50, enabled: true });
    setShowModal(true);
  };

  const openEditModal = (rule) => {
    setEditingRule(rule);
    setFormData({ name: rule.name, category: rule.category, logic: rule.logic, risk: rule.risk, enabled: rule.enabled });
    setShowModal(true);
  };

  const handleSave = () => {
    // In a real app, this would update the store
    console.log('Save rule:', formData);
    setShowModal(false);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingRule(null);
  };

  const deleteRule = (ruleName) => {
    if (window.confirm(`Delete rule "${ruleName}"?`)) {
      console.log('Delete rule:', ruleName);
    }
  };

  const averageRisk = Math.round(rules.reduce((sum, rule) => sum + rule.risk, 0) / rules.length);

  return (
    <PageShell icon={<Network size={22} />} title="Rules" subtitle="Detection rules, thresholds, and abuse categories.">
      <div className="flex flex-col gap-5">
        <div className="glass-panel p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-wide text-white">
                <Network size={20} className="text-accent" />
                Detection Rules
              </h2>
              <p className="mt-1 text-xs text-textMuted">Product abuse and fraud detection rules</p>
            </div>
            <Button variant="primary" leftIcon={<Plus size={14} />} onClick={openCreateModal}>
              Create Rule
            </Button>
          </div>

          <div className="mb-6 rounded-lg border border-white/10 bg-black/25 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted">Global Risk Threshold</p>
                <p className="text-3xl font-bold text-white">{averageRisk}</p>
              </div>
              <div className="w-48 h-2 rounded-full bg-gray-800">
                <div className="h-2 rounded-full bg-accent transition-all duration-500" style={{ width: `${averageRisk}%` }}></div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {rules.map((rule) => (
              <div key={rule.name} className="glass-panel p-4 rounded-lg border border-white/10 bg-white/[0.03]">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="truncate text-sm font-semibold text-white">{rule.name}</h3>
                      <Badge variant={rule.risk > 80 ? 'critical' : rule.risk > 60 ? 'high' : 'medium'} size="xs" dot>{rule.category}</Badge>
                      <Badge variant={rule.enabled ? 'low' : 'medium'} size="xs" dot>{rule.enabled ? 'Enabled' : 'Disabled'}</Badge>
                    </div>
                    <div className="text-xs text-textMuted font-mono bg-black/30 px-2 py-1 rounded max-w-full truncate">{rule.logic}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-accent">{rule.hits}</p>
                      <p className="text-[10px] text-textMuted">hits</p>
                    </div>
                    <div className="w-16 text-right">
                      <div className="h-1.5 rounded-full bg-gray-800">
                        <div className={`h-1.5 rounded-full ${rule.risk > 80 ? 'bg-danger' : rule.risk > 60 ? 'bg-warning' : 'bg-accent'}`} style={{ width: `${rule.risk}%` }}></div>
                      </div>
                      <span className="text-xs font-mono text-textMuted">{rule.risk}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEditModal(rule)} leftIcon={<Edit size={14} />} aria-label="Edit rule" />
                      <Button variant="ghost" size="icon" onClick={() => {}} leftIcon={<Copy size={14} />} aria-label="Duplicate rule" />
                      <Button variant="ghost" size="icon" onClick={() => {}} leftIcon={<Eye size={14} />} aria-label="View hits" />
                      <Button variant="ghost" size="icon" className="text-danger hover:text-red-400" onClick={() => deleteRule(rule.name)} leftIcon={<Trash2 size={14} />} aria-label="Delete rule" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <RuleEnginePanel />
      </div>

      <Modal isOpen={showModal} onClose={handleCloseModal} size="lg">
        <ModalHeader title={editingRule ? 'Edit Rule' : 'Create Rule'} description={editingRule ? `Editing ${editingRule.name}` : 'Define a new detection rule'} />
        <ModalBody>
          <div className="space-y-4">
            <Input label="Rule Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g., Account takeover" required />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-textMuted uppercase tracking-wider mb-1">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 bg-surface-panel border border-border-subtle rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent appearance-none bg-transparent pr-8"
                  style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%238b949e%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpolyline points=%226 9 12 15 18 9%22%3E%3C/polyline%3E%3C/svg%3E")' }}
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <Input label="Risk Score (0-100)" type="number" min="0" max="100" value={formData.risk} onChange={(e) => setFormData({ ...formData, risk: parseInt(e.target.value) || 0 })} />
            </div>
            <Textarea label="Detection Logic" value={formData.logic} onChange={(e) => setFormData({ ...formData, logic: e.target.value })} placeholder="e.g., login_failed > 5 in 5m AND new_device" rows={3} />
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.enabled}
                onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
                className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent"
              />
              <span className="text-sm">Enabled</span>
            </label>
          </div>
        </ModalBody>
        <ModalFooter>
          <ModalAction variant="secondary" onClick={handleCloseModal}>Cancel</ModalAction>
          <ModalAction variant="primary" onClick={handleSave}>Save</ModalAction>
        </ModalFooter>
      </Modal>
    </PageShell>
  );
};

export default RulesPage;