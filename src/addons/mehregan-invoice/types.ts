export type FactoraTab =
  | 'dashboard'
  | 'invoices'
  | 'templates'
  | 'products'
  | 'customers'
  | 'settings';

export type InvoiceType = 'invoice' | 'proforma';
export type PaymentType = 'cash' | 'credit';
export type TemplateCategory = 'cctv' | 'alarm' | 'combo' | 'custom';

export interface InvoiceItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  unit?: string;
  total: number;
}

export interface FactoraInvoice {
  id: string;
  number: string;
  type: InvoiceType;
  date: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  description?: string;
  paymentType: PaymentType;
  hasStamp: boolean;
  isProject?: boolean;
  templateName?: string | null;
  items: InvoiceItem[];
  totalAmount: number;
}

export interface FactoraProduct {
  id: string;
  name: string;
  price: number;
  unit?: string;
}

export interface FactoraCustomer {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  nationalCode?: string;
}

export interface FactoraTemplateItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  unit?: string;
}

export interface FactoraTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description?: string;
  items: FactoraTemplateItem[];
}

export interface FactoraSettings {
  shopName: string;
  subTitle: string;
  phone: string;
  mobile: string;
  address: string;
  nationalId?: string;
  economicCode?: string;
  cardNumber: string;
  shabaNumber?: string;
  bankName: string;
  accountOwner: string;
  terms: string;
  logoUrl?: string;
  stampUrl?: string;
  fontFamily?: string;
  defaultPaperSize?: 'A4' | 'A5';
  brandName?: string;
  slogan?: string;
}

export interface InvoiceDraftFromWizard {
  type: InvoiceType;
  number: string;
  date: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  description?: string;
  paymentType: PaymentType;
  hasStamp: boolean;
  isProject?: boolean;
  templateName?: string | null;
  items: InvoiceItem[];
  isNewFromWizard?: boolean;
}
