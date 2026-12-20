import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type TransactWriteCommandInput,
} from '@aws-sdk/lib-dynamodb';
import type { ChatMessage, Group, Member, Slip, SlipStatus } from '@secret-fredrick/shared';
import { forbidden, notFound } from './http';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
export const table = () => process.env.TABLE_NAME || 'SecretFredrick';

export type Key = { PK: string; SK: string };
export type TxItem = NonNullable<TransactWriteCommandInput['TransactItems']>[number];

/** Key builders: architecture.md §3. */
export const K = {
  meta: (gid: string): Key => ({ PK: `GROUP#${gid}`, SK: 'META' }),
  code: (code: string): Key => ({ PK: `CODE#${code}`, SK: 'GROUP' }),
  member: (gid: string, sub: string): Key => ({ PK: `GROUP#${gid}`, SK: `MEMBER#${sub}` }),
  excl: (gid: string, a: string, b: string): Key => {
    const [x, y] = a < b ? [a, b] : [b, a];
    return { PK: `GROUP#${gid}`, SK: `EXCL#${x}#${y}` };
  },
  slip: (gid: string, giverSub: string): Key => ({ PK: `GROUP#${gid}`, SK: `SLIP#${giverSub}` }),
  hash: (gid: string, hash: string): Key => ({ PK: `GROUP#${gid}`, SK: `HASH#${hash}` }),
  feed: (gid: string, ts: number, sub: string): Key => ({
    PK: `GROUP#${gid}`,
    SK: `FEED#${String(ts).padStart(15, '0')}#${sub}`,
  }),
  userGroup: (sub: string, gid: string): Key => ({ PK: `USER#${sub}`, SK: `GROUP#${gid}` }),
  thread: (gid: string, threadId: string): Key => ({ PK: `GROUP#${gid}`, SK: `CHAT#${threadId}#META` }),
  chatMsg: (gid: string, threadId: string, ts: number, id: string): Key => ({
    PK: `GROUP#${gid}`,
    SK: `CHAT#${threadId}#MSG#${String(ts).padStart(15, '0')}#${id}`,
  }),
};

export type MetaItem = Key & Omit<Group, 'gid'> & { memberCount: number };
export type MemberItem = Key & Member;
export type SlipItem = Key & Slip;
export type ExclItem = Key & { a: string; b: string };
export type FeedItem = Key & { sub: string; name: string; city: string; at: number };
export type ChatThreadItem = Key & {
  threadId: string;
  santaSub: string;
  gifteeSub: string;
  drawVersion: number;
  revealAt: string | null;
  archived: boolean;
  createdAt: number;
};
export type ChatMessageItem = Key & ChatMessage;

export async function get<T>(key: Key): Promise<T | undefined> {
  const r = await ddb.send(new GetCommand({ TableName: table(), Key: key }));
  return r.Item as T | undefined;
}

export async function put(item: object, condition?: string): Promise<void> {
  await ddb.send(new PutCommand({ TableName: table(), Item: item, ConditionExpression: condition }));
}

export async function del(key: Key): Promise<void> {
  await ddb.send(new DeleteCommand({ TableName: table(), Key: key }));
}

/** Query one partition by SK prefix, following pagination. */
export async function query<T>(
  pk: string,
  skPrefix: string,
  opts: { limit?: number; newestFirst?: boolean } = {},
): Promise<T[]> {
  const out: T[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const r = await ddb.send(
      new QueryCommand({
        TableName: table(),
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: { ':pk': pk, ':sk': skPrefix },
        ScanIndexForward: !opts.newestFirst,
        Limit: opts.limit,
        ExclusiveStartKey: start,
      }),
    );
    out.push(...((r.Items as T[]) ?? []));
    start = r.LastEvaluatedKey;
    if (opts.limit && out.length >= opts.limit) break;
  } while (start);
  return opts.limit ? out.slice(0, opts.limit) : out;
}

/**
 * Build an UpdateItem request from plain objects. `set` fields are SET, `add` fields are ADD
 * (numeric counters), `cond` is an equality map ANDed into the ConditionExpression.
 */
export function updateOf(
  key: Key,
  set: Record<string, unknown>,
  opts: { add?: Record<string, number>; cond?: Record<string, unknown>; mustExist?: boolean } = {},
) {
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const parts: string[] = [];
  let i = 0;
  const setParts = Object.entries(set)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => {
      names[`#s${i}`] = k;
      values[`:s${i}`] = v;
      return `#s${i} = :s${i++}`;
    });
  if (setParts.length) parts.push('SET ' + setParts.join(', '));
  const addParts = Object.entries(opts.add ?? {}).map(([k, v]) => {
    names[`#a${i}`] = k;
    values[`:a${i}`] = v;
    return `#a${i} :a${i++}`;
  });
  if (addParts.length) parts.push('ADD ' + addParts.join(', '));
  const conds: string[] = [];
  if (opts.mustExist) conds.push('attribute_exists(PK)');
  for (const [k, v] of Object.entries(opts.cond ?? {})) {
    names[`#c${i}`] = k;
    values[`:c${i}`] = v;
    conds.push(`#c${i} = :c${i++}`);
  }
  return {
    TableName: table(),
    Key: key,
    UpdateExpression: parts.join(' '),
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: Object.keys(values).length ? values : undefined,
    ConditionExpression: conds.length ? conds.join(' AND ') : undefined,
  };
}

export async function update(...args: Parameters<typeof updateOf>): Promise<void> {
  await ddb.send(new UpdateCommand(updateOf(...args)));
}

export const tx = {
  put: (Item: object, ConditionExpression?: string): TxItem => ({
    Put: { TableName: table(), Item: Item as Record<string, unknown>, ConditionExpression },
  }),
  del: (Key: Key): TxItem => ({ Delete: { TableName: table(), Key } }),
  update: (...args: Parameters<typeof updateOf>): TxItem => ({ Update: updateOf(...args) }),
};

export async function transact(items: TxItem[]): Promise<void> {
  if (!items.length) return;
  if (items.length > 100) throw new Error(`transaction too large (${items.length} items)`);
  await ddb.send(new TransactWriteCommand({ TransactItems: items }));
}

/** Non-atomic bulk writes (used for full draws, which are guarded by the drawVersion lock instead). */
export async function batchWrite(puts: object[], deletes: Key[]): Promise<void> {
  const reqs = [
    ...deletes.map((Key) => ({ DeleteRequest: { Key } })),
    ...puts.map((Item) => ({ PutRequest: { Item } })),
  ];
  for (let i = 0; i < reqs.length; i += 25) {
    let pending: typeof reqs | undefined = reqs.slice(i, i + 25);
    for (let attempt = 0; pending?.length && attempt < 6; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 50 * 2 ** attempt));
      const r = await ddb.send(new BatchWriteCommand({ RequestItems: { [table()]: pending } }));
      pending = r.UnprocessedItems?.[table()] as typeof reqs | undefined;
    }
    if (pending?.length) throw new Error('batch write did not finish');
  }
}

export const isConditionFailure = (e: unknown) => {
  const name = (e as { name?: string })?.name;
  return name === 'ConditionalCheckFailedException' || name === 'TransactionCanceledException';
};

/* ---------- access checks ---------- */

export async function loadMeta(gid: string): Promise<MetaItem> {
  const meta = await get<MetaItem>(K.meta(gid));
  if (!meta) throw notFound('No such group');
  return meta;
}

export async function requireMember(gid: string, sub: string): Promise<{ meta: MetaItem; me: MemberItem }> {
  const [meta, me] = await Promise.all([loadMeta(gid), get<MemberItem>(K.member(gid, sub))]);
  if (!me) throw forbidden('You are not in this group');
  return { meta, me };
}

export async function requireOrganizer(gid: string, sub: string): Promise<MetaItem> {
  const meta = await loadMeta(gid);
  if (meta.organizerSub !== sub) throw forbidden('Only the host can do that');
  return meta;
}

export const subOfMember = (m: { SK: string }) => m.SK.slice('MEMBER#'.length);
export const membersOf = (gid: string) => query<MemberItem>(`GROUP#${gid}`, 'MEMBER#');
export const exclusionsOf = (gid: string) => query<ExclItem>(`GROUP#${gid}`, 'EXCL#');
export type { SlipStatus };
