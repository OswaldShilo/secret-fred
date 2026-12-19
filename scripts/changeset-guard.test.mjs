// node --test scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewChangeSet } from './changeset-guard.mjs';

const change = (LogicalResourceId, Action, Replacement, ResourceType = 'AWS::EC2::Instance') => ({
  ResourceChange: { LogicalResourceId, Action, Replacement, ResourceType },
});

test('in-place updates and additions pass', () => {
  const r = reviewChangeSet({
    Changes: [change('SecurityHeaders', 'Modify', 'False', 'AWS::CloudFront::ResponseHeadersPolicy'), change('NewThing', 'Add', undefined, 'AWS::SSM::Parameter')],
  });
  assert.deepEqual(r.blocked, []);
  assert.equal(r.lines.length, 2);
});

test('an instance replacement is blocked and named', () => {
  const r = reviewChangeSet({ Changes: [change('SecurityHeaders', 'Modify', 'False'), change('Instance', 'Modify', 'True')] });
  assert.equal(r.blocked.length, 1);
  assert.match(r.blocked[0], /Instance \(AWS::EC2::Instance\) would be REPLACED/);
});

test('Conditional replacement and deletions are blocked too', () => {
  const r = reviewChangeSet({ Changes: [change('Instance', 'Modify', 'Conditional'), change('ElasticIp', 'Remove', undefined, 'AWS::EC2::EIP')] });
  assert.equal(r.blocked.length, 2);
  assert.match(r.blocked[0], /MIGHT be replaced/);
  assert.match(r.blocked[1], /ElasticIp .* would be DELETED/);
});

test('an empty change set passes', () => {
  assert.deepEqual(reviewChangeSet({ Changes: [] }), { lines: [], blocked: [] });
  assert.deepEqual(reviewChangeSet({}), { lines: [], blocked: [] });
});
