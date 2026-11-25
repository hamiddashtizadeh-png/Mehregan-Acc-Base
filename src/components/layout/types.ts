import { LucideIcon } from 'lucide-react';
import { FoundationDataResponse, PublicUser } from '../../types/foundation';

export type WorkspaceTab =
  | 'DASHBOARD'
  | 'BUSINESS_FEATURES_HUB'
  | 'SALES'
  | 'PURCHASES'
  | 'PARTIES'
  | 'INVENTORY'
  | 'ACCOUNTING'
  | 'TREASURY'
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
  group: 'CORE' | 'COMMERCE' | 'FINANCE' | 'INDUSTRY' | 'SYSTEM';
  isPrimaryModule?: boolean;
}

export interface ERPLayoutProps {
  activeTab: WorkspaceTab;
  onNavigateTab: (tab: WorkspaceTab) => void;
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
