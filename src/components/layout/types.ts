import { LucideIcon } from 'lucide-react';
import { FoundationDataResponse } from '../../types/foundation';
import type { ReportCategoryKey } from '../ReportsHubView';

export type WorkspaceTab =
  | 'DASHBOARD'
  | 'SMART_AGENT'
  | 'SALES_PERFORMANCE'
  | 'BUSINESS_FEATURES_HUB'
  | 'REPORTS_HUB'
  | 'SALES'
  | 'PURCHASES'
  | 'PARTIES'
  | 'INVENTORY'
  | 'ACCOUNTING'
  | 'TREASURY'
  | 'EXPENSES_INCOMES'
  | 'BANKS_CASH_REPORT'
  | 'LOANS'
  | 'SHAREHOLDERS'
  | 'INSTALLATION'
  | 'DEPLOYMENT'
  | 'USERS'
  | 'RBAC'
  | 'AUDIT'
  | 'SETTINGS_HEALTH'
  | 'GOLD_DUAL_LEDGER'
  | 'RESTAURANT_CAFE'
  | 'WHOLESALE_DISTRIBUTION'
  | 'MOBILE_ELECTRONICS'
  | 'SERVICES_CONTRACTING'
  | 'MEHREGAN_DEDICATED_INVOICE';

export interface NavItemConfig {
  id: WorkspaceTab;
  titleFa: string;
  shortTitleFa?: string;
  badgeFa?: string;
  badgeColor?: string;
  icon: LucideIcon;
  descriptionFa?: string;
  visible?: boolean;
  requiredRole?: string[];
  group: 'CORE' | 'COMMERCE' | 'FINANCE' | 'REPORTS' | 'INDUSTRY' | 'SYSTEM';
  isPrimaryModule?: boolean;
}

export interface ERPLayoutProps {
  activeTab: WorkspaceTab;
  onNavigateTab: (tab: WorkspaceTab) => void;
  activeReportCategory?: ReportCategoryKey;
  onOpenReport?: (category: ReportCategoryKey) => void;
  foundationData: FoundationDataResponse | null;
  onRefresh: () => Promise<void>;
  onOpenGlobalSearch: () => void;
  onOpenNlAction: () => void;
  onOpenActionInbox: () => void;
  urgentActionCount: number;
  onOpenChangePassword: () => void;
  onOpenLoginModal: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}
