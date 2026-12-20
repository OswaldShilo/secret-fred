/** A pair of member ids who never draw each other, in either direction. */
export type Exclusion = [string, string];

/** giver id -> receiver id. Only ever held by the draw Lambda and /me/slip. */
export type Pairs = Record<string, string>;

/** A source of randomness in [0, 1). Injected so tests can be repeatable. */
export type Rng = () => number;

export type SlipStatus = 'sealed' | 'opened' | 'updated';

export interface Group {
  gid: string;
  name: string;
  budgetInr: number;
  exchangeDate: string;
  code: string;
  organizerSub: string;
  organizerName: string;
  expected: number;
  locked: boolean;
  drawVersion: number;
  drawn: boolean;
  receipt: string;
  cycleLengths: number[];
  createdAt: number;
}

export interface Member {
  sub: string;
  name: string;
  city: string;
  joinedAt: number;
  wishlist: string[];
  address: string;
  slipStatus?: SlipStatus;
  /** false when the organizer runs the group without taking part in the draw */
  inDraw?: boolean;
}

export interface Slip {
  giverSub: string;
  receiverSub: string;
  salt: string;
  hash: string;
  version: number;
}

/** Hall's theorem witness: every giver in S can only give to someone in N, and |N| < |S|. */
export interface HallWitness {
  S: string[];
  N: string[];
}

export interface StuckExplanation {
  givers: string[];
  recipients: string[];
  /** Exclusions involving the stuck givers; relaxing one of them may unblock the draw. */
  suggestions: Exclusion[];
}

export type DrawResult =
  | { ok: true; pairs: Pairs; cycleLengths: number[]; oneLoop: boolean }
  | { ok: false; stuck: StuckExplanation };

export interface RepairResult {
  /** The new pairs, or null when the group became too small or no valid draw exists any more. */
  pairs: Pairs | null;
  /** Givers whose slip changed (they need a new salt + hash). */
  changed: string[];
  fullRedraw: boolean;
}

export type ChatRole = 'SANTA' | 'GIFTEE';

export interface ChatMessage {
  id: string;
  senderRole: ChatRole;
  body: string;
  createdAt: number;
}

export interface ChatThreadSummary {
  threadId: string;
  role: ChatRole;
  revealAt: string | null;
  revealed: boolean;
  /** 'Secret Santa' or 'Giftee' before reveal; Santa's name once revealed. */
  counterpartyLabel: string;
  archived: boolean;
}
