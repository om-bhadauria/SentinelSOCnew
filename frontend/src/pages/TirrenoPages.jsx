import React, { lazy, Suspense } from 'react';

const ActivityPage = lazy(() => import('./tirreno/ActivityPage'));
const ManualReviewPage = lazy(() => import('./tirreno/ManualReviewPage'));
const BlacklistPage = lazy(() => import('./tirreno/BlacklistPage'));
const UsersPage = lazy(() => import('./tirreno/UsersPage'));
const SingleUserPage = lazy(() => import('./tirreno/SingleUserPage'));
const IpAddressesPage = lazy(() => import('./tirreno/IpAddressesPage'));
const CountriesPage = lazy(() => import('./tirreno/CountriesPage'));
const NetworksPage = lazy(() => import('./tirreno/NetworksPage'));
const ResourcesPage = lazy(() => import('./tirreno/ResourcesPage'));
const FieldHistoryPage = lazy(() => import('./tirreno/FieldHistoryPage'));
const RulesPage = lazy(() => import('./tirreno/RulesPage'));
const PresetRulesPage = lazy(() => import('./tirreno/PresetRulesPage'));
const ApiPage = lazy(() => import('./tirreno/ApiPage'));
const BuiltForPage = lazy(() => import('./tirreno/BuiltForPage'));
const DeploymentPage = lazy(() => import('./tirreno/DeploymentPage'));
const SettingsPage = lazy(() => import('./tirreno/SettingsPage'));
const LogbookPage = lazy(() => import('./tirreno/LogbookPage'));

const pageMap = {
  'manual-review': ManualReviewPage,
  blacklist: BlacklistPage,
  activity: ActivityPage,
  users: UsersPage,
  'single-user': SingleUserPage,
  'ip-addresses': IpAddressesPage,
  countries: CountriesPage,
  networks: NetworksPage,
  resources: ResourcesPage,
  'field-history': FieldHistoryPage,
  rules: RulesPage,
  'preset-rules': PresetRulesPage,
  api: ApiPage,
  'built-for': BuiltForPage,
  deployment: DeploymentPage,
  settings: SettingsPage,
  logbook: LogbookPage,
};

const LoadingFallback = () => (
  <div className="glass-panel p-6 text-textMuted flex items-center justify-center h-[400px]">
    <div className="flex flex-col items-center gap-4">
      <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      <span className="text-sm">Loading module...</span>
    </div>
  </div>
);

const TirrenoPageRouter = ({ page }) => {
  const Page = pageMap[page] || ActivityPage;
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Page />
    </Suspense>
  );
};

export default TirrenoPageRouter;