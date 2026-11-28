import React from 'react';
import { Settings, ShieldAlert, Bell, User, Moon, Palette, Globe, Key, Trash2, Save, RefreshCw } from 'lucide-react';
import useStore from '../../store/useStore';
import { PageShell, Badge, Button, ToggleRow, Input, Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../shared/ui';

const SettingsPage = () => {
  const settings = useStore((state) => state.settings);
  const updateSettings = useStore((state) => state.updateSettings);
  const clearData = useStore((state) => state.clearData);
  const hydrateDemoWorkspace = useStore((state) => state.hydrateDemoWorkspace);

  return (
    <PageShell icon={<Settings size={22} />} title="Settings" subtitle="Workspace controls, alert filtering, and data management.">
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <div className="space-y-5">
          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Bell size={20} className="text-accent" /> Notifications</CardTitle>
              <CardDescription>Configure how and when you receive alerts</CardDescription>
            </CardHeader>
            <CardContent>
              <ToggleRow
                label="Enable Notifications"
                active={settings.enableNotifications}
                onClick={() => updateSettings({ enableNotifications: !settings.enableNotifications })}
                description="Receive real-time notifications for new alerts and events"
              />
              <div className="border-t border-white/10 my-4" />
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted mb-3">Severity Filters</p>
              {Object.entries(settings.severityFilters).map(([severity, active]) => (
                <ToggleRow
                  key={severity}
                  label={`${severity.charAt(0).toUpperCase()}${severity.slice(1)} alerts`}
                  active={active}
                  onClick={() => updateSettings({ severityFilters: { ...settings.severityFilters, [severity]: !active } })}
                  description={`Show/hide ${severity} severity alerts in feeds and dashboard`}
                />
              ))}
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><User size={20} className="text-accent" /> Profile & Preferences</CardTitle>
              <CardDescription>Manage your account settings and display preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input label="Display Name" placeholder="Admin SOC" value="Admin SOC" />
              <Input label="Email" type="email" placeholder="admin@sentinel.soc" value="admin@sentinel.soc" />
              <Input label="Timezone" placeholder="UTC" value="UTC" />
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent" defaultChecked />
                  <span className="text-sm">Compact density mode</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent" />
                  <span className="text-sm">Auto-refresh dashboards</span>
                </label>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Moon size={20} className="text-purple-400" /> Appearance</CardTitle>
              <CardDescription>Customize the look and feel of your workspace</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-textMuted uppercase tracking-wider mb-2">Theme</label>
                <div className="grid grid-cols-3 gap-3">
                  {['Dark', 'Light', 'System'].map((theme) => (
                    <label key={theme} className="cursor-pointer relative">
                      <input type="radio" name="theme" className="sr-only" defaultChecked={theme === 'Dark'} />
                      <div className={`p-4 rounded-lg border-2 transition-colors ${theme === 'Dark' ? 'border-accent bg-accent/10' : 'border-white/10 hover:border-white/20'}`}>
                        <div className={`w-12 h-8 rounded-lg ${theme === 'Dark' ? 'bg-gray-900 border border-gray-700' : theme === 'Light' ? 'bg-white border border-gray-200' : 'bg-gradient-to-r from-gray-900 to-white'}`} />
                        <span className="mt-2 block text-sm font-medium text-white">{theme}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-textMuted uppercase tracking-wider mb-2">Accent Color</label>
                <div className="flex gap-3">
                  {['#00ffcc', '#00d47e', '#6366f1', '#f97316', '#ec4899'].map((color) => (
                    <label key={color} className="cursor-pointer relative">
                      <input type="radio" name="accent" className="sr-only" defaultChecked={color === '#00ffcc'} />
                      <div className={`w-12 h-12 rounded-xl border-3 transition-colors ${color === '#00ffcc' ? 'border-white' : 'border-transparent hover:border-white/20'}`} style={{ backgroundColor: color }} />
                    </label>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Trash2 size={20} className="text-danger" /> Data Management</CardTitle>
              <CardDescription>Reset or export your workspace data</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 p-4 bg-danger/5 border border-danger/20 rounded-lg">
                <div className="flex-1">
                  <p className="font-semibold text-white">Clear All Data</p>
                  <p className="text-sm text-textMuted mt-1">Permanently delete all alerts, incidents, user risks, and simulation data. This cannot be undone.</p>
                </div>
                <Button variant="danger" onClick={() => { if (window.confirm('Clear all workspace data? This cannot be undone.')) clearData(); }}>Clear Data</Button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 p-4 bg-warning/5 border border-warning/20 rounded-lg">
                <div className="flex-1">
                  <p className="font-semibold text-white">Reset Demo Workspace</p>
                  <p className="text-sm text-textMuted mt-1">Reload the default demo scenario with sample alerts, incidents, and user risks.</p>
                </div>
                <Button variant="warning" onClick={() => hydrateDemoWorkspace()}>Reset Demo</Button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 p-4 bg-accent/5 border border-accent/20 rounded-lg">
                <div className="flex-1">
                  <p className="font-semibold text-white">Export Workspace</p>
                  <p className="text-sm text-textMuted mt-1">Download all current data as JSON for backup or migration.</p>
                </div>
                <Button variant="secondary" leftIcon={<Save size={14} />} onClick={() => {}}>Export JSON</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
};

export default SettingsPage;