// A small in-memory DynamoDB behind aws-sdk-client-mock. It understands exactly the expression
// shapes that src/lib/db.ts generates, and rejects what real DynamoDB rejects (e.g. two writes to
// the same item in one transaction or batch).
import { mockClient } from 'aws-sdk-client-mock';
import {
  BatchWriteCommand,
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';

type Item = Record<string, unknown> & { PK: string; SK: string };
type Names = Record<string, string> | undefined;
type Values = Record<string, unknown> | undefined;

const err = (name: string, message = name) => Object.assign(new Error(message), { name });
const k = (key: { PK: unknown; SK: unknown }) => `${key.PK}\u0000${key.SK}`;
const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));

export class FakeDb {
  items = new Map<string, Item>();
  /** Runs once right before the next TransactWrite / conditional Update is evaluated. */
  beforeNextWrite: (() => void) | null = null;
  mock = mockClient(DynamoDBDocumentClient);

  constructor() {
    this.mock.on(GetCommand).callsFake((i) => ({ Item: clone(this.items.get(k(i.Key))) }));
    this.mock.on(PutCommand).callsFake((i) => {
      this.hook();
      this.check(this.items.get(k(i.Item)), i.ConditionExpression, i.ExpressionAttributeNames, i.ExpressionAttributeValues);
      this.items.set(k(i.Item), clone(i.Item));
      return {};
    });
    this.mock.on(DeleteCommand).callsFake((i) => {
      this.items.delete(k(i.Key));
      return {};
    });
    this.mock.on(UpdateCommand).callsFake((i) => {
      this.hook();
      this.applyUpdate(i);
      return {};
    });
    this.mock.on(QueryCommand).callsFake((i) => {
      if (i.KeyConditionExpression !== 'PK = :pk AND begins_with(SK, :sk)') throw err('ValidationException');
      const pk = i.ExpressionAttributeValues[':pk'];
      const sk = i.ExpressionAttributeValues[':sk'];
      let out = [...this.items.values()]
        .filter((it) => it.PK === pk && it.SK.startsWith(sk))
        .sort((a, b) => (a.SK < b.SK ? -1 : 1));
      if (i.ScanIndexForward === false) out.reverse();
      if (i.Limit) out = out.slice(0, i.Limit);
      return { Items: out.map(clone) };
    });
    this.mock.on(TransactWriteCommand).callsFake((i) => {
      this.hook();
      const ops = i.TransactItems as Record<string, Record<string, any>>[];
      if (ops.length > 100) throw err('ValidationException', 'too many items');
      const keys = ops.map((op) => {
        const o = op.Put ?? op.Update ?? op.Delete ?? op.ConditionCheck;
        return k(o.Item ?? o.Key);
      });
      if (new Set(keys).size !== keys.length)
        throw err('ValidationException', 'Transaction request cannot include multiple operations on one item');
      // all conditions first, then apply: all-or-nothing
      const snapshot = new Map(this.items);
      try {
        for (const op of ops) {
          if (op.Put) {
            this.check(this.items.get(k(op.Put.Item)), op.Put.ConditionExpression, op.Put.ExpressionAttributeNames, op.Put.ExpressionAttributeValues);
            this.items.set(k(op.Put.Item), clone(op.Put.Item));
          } else if (op.Delete) this.items.delete(k(op.Delete.Key));
          else if (op.Update) this.applyUpdate(op.Update);
        }
      } catch (e) {
        this.items = snapshot;
        if ((e as Error).name === 'ValidationException') throw e;
        throw err('TransactionCanceledException', String(e));
      }
      return {};
    });
    this.mock.on(BatchWriteCommand).callsFake((i) => {
      const reqs = Object.values(i.RequestItems)[0] as Record<string, any>[];
      if (reqs.length > 25) throw err('ValidationException', 'too many items');
      const keys = reqs.map((r) => k(r.PutRequest?.Item ?? r.DeleteRequest.Key));
      if (new Set(keys).size !== keys.length) throw err('ValidationException', 'duplicate keys in batch');
      for (const r of reqs) {
        if (r.PutRequest) this.items.set(k(r.PutRequest.Item), clone(r.PutRequest.Item));
        else this.items.delete(k(r.DeleteRequest.Key));
      }
      return {};
    });
  }

  private hook() {
    const h = this.beforeNextWrite;
    this.beforeNextWrite = null;
    h?.();
  }

  private check(item: Item | undefined, cond: string | undefined, names: Names, values: Values) {
    if (!cond) return;
    const name = (s: string) => (s.startsWith('#') ? names![s] : s);
    for (const clause of cond.split(' AND ')) {
      let m: RegExpMatchArray | null;
      if ((m = clause.match(/^attribute_not_exists\((\S+)\)$/))) {
        if (item && item[name(m[1])] !== undefined) throw err('ConditionalCheckFailedException');
      } else if ((m = clause.match(/^attribute_exists\((\S+)\)$/))) {
        if (!item || item[name(m[1])] === undefined) throw err('ConditionalCheckFailedException');
      } else if ((m = clause.match(/^(\S+) = (:\S+)$/))) {
        if (!item || JSON.stringify(item[name(m[1])]) !== JSON.stringify(values![m[2]]))
          throw err('ConditionalCheckFailedException');
      } else throw err('ValidationException', `unsupported condition ${clause}`);
    }
  }

  private applyUpdate(u: Record<string, any>) {
    const key = k(u.Key);
    const cur = this.items.get(key);
    // ConditionExpression is checked against the existing item (or none)
    this.check(cur, u.ConditionExpression, u.ExpressionAttributeNames, u.ExpressionAttributeValues);
    const next: Item = clone(cur) ?? { ...u.Key };
    const names = u.ExpressionAttributeNames as Record<string, string>;
    const values = (u.ExpressionAttributeValues ?? {}) as Record<string, unknown>;
    for (const part of (u.UpdateExpression as string).split(/(?=\b(?:SET|ADD|REMOVE) )/)) {
      const [verb, ...rest] = part.trim().split(' ');
      const body = rest.join(' ');
      for (const clause of body.split(', ')) {
        if (verb === 'SET') {
          const [n, v] = clause.split(' = ');
          next[names[n]] = clone(values[v]);
        } else if (verb === 'ADD') {
          const [n, v] = clause.split(' ');
          next[names[n]] = ((next[names[n]] as number) ?? 0) + (values[v] as number);
        } else throw err('ValidationException', `unsupported update ${part}`);
      }
    }
    this.items.set(key, next);
  }

  prefix(pk: string, sk: string) {
    return [...this.items.values()].filter((i) => i.PK === pk && i.SK.startsWith(sk));
  }

  reset() {
    this.items.clear();
    this.beforeNextWrite = null;
  }
}
