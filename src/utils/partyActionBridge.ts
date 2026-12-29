import { PartyRecord } from '../types/foundation';
import { WorkspaceTab } from '../components/layout/types';

export type PartyDirectActionType = 'SALE' | 'PURCHASE' | 'RECEIPT' | 'PAYMENT';

export interface PartyActionPayload {
  action: PartyDirectActionType;
  partyId: number;
  partyNameFa: string;
  amountIrr?: number;
  noteFa?: string;
  sourceTab?: WorkspaceTab;
  timestamp: number;
}

export interface PartyReturnContext {
  sourceTab: WorkspaceTab;
  partyId: number;
  partyNameFa: string;
  action: PartyDirectActionType;
  timestamp: number;
}

export const PARTY_ACTION_EVENT = 'mehregan:open-party-action';
export const PARTY_UPDATED_EVENT = 'mehregan:party-updated';
export const PARTY_RETURN_CTX_EVENT = 'mehregan:party-return-ctx';
export const OPEN_PARTY_PROFILE_EVENT = 'mehregan:open-party-profile';

const RETURN_CTX_KEY = 'mehregan_return_party_ctx';

export function getPartyReturnContext(): PartyReturnContext | null {
  try {
    const raw = sessionStorage.getItem(RETURN_CTX_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PartyReturnContext;
    if (!parsed || !parsed.partyId || !parsed.sourceTab) return null;
    // Expire after 30 minutes
    if (Date.now() - (parsed.timestamp || 0) > 30 * 60 * 1000) {
      sessionStorage.removeItem(RETURN_CTX_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPartyReturnContext() {
  try {
    sessionStorage.removeItem(RETURN_CTX_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(PARTY_RETURN_CTX_EVENT, { detail: null }));
}

export function dispatchPartyAction(
  action: PartyDirectActionType,
  party: Pick<PartyRecord, 'id' | 'fullName' | 'transactionsSummary'>,
  opts: {
    onNavigateTab: (tab: WorkspaceTab) => void;
    amountIrr?: number;
    noteFa?: string;
    sourceTab?: WorkspaceTab;
  }
) {
  const defaultBalIrr = Math.abs(Number(party.transactionsSummary?.netBalanceIrr || 0));
  const payload: PartyActionPayload = {
    action,
    partyId: party.id,
    partyNameFa: party.fullName,
    amountIrr:
      opts.amountIrr !== undefined
        ? Math.max(0, Math.round(opts.amountIrr))
        : (action === 'RECEIPT' || action === 'PAYMENT') && defaultBalIrr > 0
        ? defaultBalIrr
        : undefined,
    noteFa:
      opts.noteFa ??
      (action === 'RECEIPT'
        ? `دریافت وجه از ${party.fullName}`
        : action === 'PAYMENT'
        ? `پرداخت وجه به ${party.fullName}`
        : undefined),
    sourceTab: opts.sourceTab,
    timestamp: Date.now(),
  };

  if (opts.sourceTab === 'PARTIES' || opts.sourceTab === 'SMART_AGENT') {
    const returnCtx: PartyReturnContext = {
      sourceTab: opts.sourceTab,
      partyId: party.id,
      partyNameFa: party.fullName,
      action,
      timestamp: Date.now(),
    };
    try {
      sessionStorage.setItem(RETURN_CTX_KEY, JSON.stringify(returnCtx));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent(PARTY_RETURN_CTX_EVENT, { detail: returnCtx }));
  }

  (window as any).__mehreganPendingPartyAction = payload;

  const targetTab: WorkspaceTab =
    action === 'SALE'
      ? 'SALES'
      : action === 'PURCHASE'
      ? 'PURCHASES'
      : 'TREASURY';

  opts.onNavigateTab(targetTab);

  // Dispatch after a short tick so freshly mounted tabs receive it reliably
  window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent<PartyActionPayload>(PARTY_ACTION_EVENT, { detail: payload }));
  }, 90);
}

export function triggerReturnToParty(
  ctx: PartyReturnContext,
  onNavigateTab?: (tab: WorkspaceTab) => void
) {
  clearPartyReturnContext();
  if (onNavigateTab) {
    onNavigateTab(ctx.sourceTab);
  }
  window.setTimeout(() => {
    window.dispatchEvent(
      new CustomEvent(OPEN_PARTY_PROFILE_EVENT, {
        detail: {
          sourceTab: ctx.sourceTab,
          partyId: ctx.partyId,
          partyNameFa: ctx.partyNameFa,
          timestamp: Date.now(),
        },
      })
    );
  }, 80);
}

export function consumePendingPartyAction(
  actions: PartyDirectActionType[],
  maxAgeMs = 15000
): PartyActionPayload | null {
  const pending = (window as any).__mehreganPendingPartyAction as PartyActionPayload | undefined;
  if (!pending) return null;
  if (!actions.includes(pending.action)) return null;
  if (Date.now() - (pending.timestamp || 0) > maxAgeMs) {
    delete (window as any).__mehreganPendingPartyAction;
    return null;
  }
  delete (window as any).__mehreganPendingPartyAction;
  return pending;
}

export function emitPartyUpdated(partyId?: number | null) {
  window.dispatchEvent(
    new CustomEvent(PARTY_UPDATED_EVENT, {
      detail: { partyId: partyId ? Number(partyId) : null, timestamp: Date.now() },
    })
  );
}
