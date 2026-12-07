import { expect, it } from 'vitest';
import { backend as b } from '../src/editor/backend';
import sample from '../fixtures/uml-submachine-internal.smd.json';

it('edits and projects nested fields without sharing mutable data', () => {
  const doc = b.importExternalGraph(sample);
  const next = b.updateNodeProperties(doc, 'controller', { label: 'new' });
  next.nodes.find((n) => n.id === 'controller')!.behaviors!.do!.push('changed');
  b.projectVisibleGraph(next).nodes.find((n) => n.id === 'controller')!.internalTransitions![0].guard =
    'different';
  expect(doc.nodes.find((n) => n.id === 'controller')!.behaviors!.do).toEqual(['monitor()']);
  expect(next.nodes.find((n) => n.id === 'controller')!.internalTransitions![0].guard).toBe('資料有效 && ready');
});

it('adds composite endpoints, edits labels and removes a subtree with all incident edges', () => {
  const doc = b.addRegion(b.importExternalGraph(sample), {
    id: 'extra',
    parentId: null,
    x: 0,
    y: 0,
    width: 200,
    height: 100,
  });
  const linked = b.addEdge(doc, {
    id: 'new',
    source: 'extra',
    target: 'running',
    waypoints: [],
    sourceText: 'old',
  });
  const edited = b.updateEdgeProperties(linked, 'new', { effect: 'new' });
  expect(edited.edges.at(-1)?.sourceText).toBeUndefined();
  const removed = b.removeElement(edited, 'running');
  expect(removed.regions.map((r) => r.id)).toEqual(['extra']);
  expect(removed.nodes.map((n) => n.id)).toEqual(['start', 'done']);
  expect(removed.edges).toEqual([]);
  expect(linked.edges.at(-1)?.sourceText).toBe('old');
});

it('pins an entry point in a nested lane to the composite boundary', () => {
  const doc = b.importExternalGraph(sample);
  Object.assign(doc.regions[0], { x: 0, y: 0, width: 200, height: 100 });
  const moved = b.moveNode(doc, 'entry', 320, 21);
  expect(moved.nodes.find((n) => n.id === 'entry')).toMatchObject({ x: 191, y: 21 });
  expect(moved.regions).toEqual(doc.regions);
});

it('resizes UML symbols to their exact dimensions and preserves a bar orientation across edits', () => {
  const doc = b.importExternalGraph({ nodes: [{ id: 'n' }], edges: [] });
  const initial = b.updateNodeProperties(doc, 'n', { umlKind: 'pseudostate', pseudostateKind: 'initial' });
  expect(initial.nodes[0]).toMatchObject({ width: 24, height: 24 });
  const fork = b.updateNodeProperties(initial, 'n', { pseudostateKind: 'fork' }, 'TB');
  expect(fork.nodes[0]).toMatchObject({ width: 48, height: 14 });
  const join = b.updateNodeProperties(fork, 'n', { pseudostateKind: 'join' });
  expect(join.nodes[0]).toMatchObject({ width: 48, height: 14 });
  expect(b.updateNodeProperties(join, 'n', { pseudostateKind: 'entryPoint' }).nodes[0]).toMatchObject({
    width: 18,
    height: 18,
  });
  expect(
    b.updateNodeProperties(join, 'n', { umlKind: 'final' }).nodes[0],
  ).toMatchObject({ width: 24, height: 24 });
  expect(doc.nodes[0]).toMatchObject({ width: 120, height: 50 });
});

it.each(['LR', 'TB'] as const)('preserves lane padding and restores a hidden divider in %s', (direction) => {
  const doc = b.importExternalGraph(sample);
  const [parent, first, second] = doc.regions;
  const horizontal = direction === 'LR';
  Object.assign(parent, { x: 10, y: 20, width: 300, height: 300 });
  Object.assign(first, { x: 26, y: 50, width: horizontal ? 268 : 134, height: horizontal ? 120 : 254 });
  Object.assign(second, {
    x: horizontal ? 26 : 160,
    y: horizontal ? 170 : 50,
    width: first.width,
    height: first.height,
  });
  // WP2 can omit the segments entirely when the caption consumes the span.
  delete second.separatorSegments;
  const before = b.updateRegionProperties(doc, second.id, { label: '短名稱' });
  expect(before.regions[2].separatorSegments).toHaveLength(2);
  const moved = b.moveNode(before, 'controller', horizontal ? 420 : 65, horizontal ? 65 : 500);
  const [frame, lane1, lane2] = moved.regions;
  for (const lane of [lane1, lane2]) {
    if (horizontal) {
      expect(lane.x - frame.x).toBe(16);
      expect(frame.x + frame.width - lane.x - lane.width).toBe(16);
    } else {
      expect(lane.y - frame.y).toBe(30);
      expect(frame.y + frame.height - lane.y - lane.height).toBe(16);
    }
  }
  expect(b.moveNode(moved, 'controller', horizontal ? 420 : 65, horizontal ? 65 : 500).regions).toEqual(
    moved.regions,
  );
  expect(moved.nodes.filter((n) => n.id !== 'controller')).toEqual(doc.nodes.filter((n) => n.id !== 'controller'));
  const long = Array.from({ length: 100 }, () => '長標題'.repeat(100)).join('\n');
  const hidden = b.updateRegionProperties(moved, second.id, { label: long });
  expect(hidden.regions[2].separatorSegments).toEqual([]);
  const saved = b.loadSavedDocument(b.exportDocument(hidden));
  const restored = b.updateRegionProperties(saved, second.id, { label: '短名稱' });
  expect(restored.regions[2].separatorSegments).toEqual(moved.regions[2].separatorSegments);
  expect(
    b.removeElement(restored, first.id).regions.find((r) => r.id === second.id)?.separatorSegments,
  ).toBeUndefined();
});
