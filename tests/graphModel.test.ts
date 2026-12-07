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

it('extends lane dividers and preserves the caption gap without moving siblings', () => {
  const doc = b.importExternalGraph(sample);
  Object.assign(doc.regions[0], { width: 300, height: 300 });
  Object.assign(doc.regions[2], {
    y: 150,
    separatorSegments: [
      [
        { x: 0, y: 150 },
        { x: 300, y: 150 },
      ],
    ],
  });
  const moved = b.moveNode(doc, 'controller', 500, 20);
  const segs = moved.regions[2].separatorSegments!;
  expect(segs).toHaveLength(2);
  expect(b.moveNode(moved, 'controller', 500, 20).regions).toEqual(moved.regions);
  expect(
    b.removeElement(moved, 'control-region').regions.find((r) => r.id === 'monitor-region')?.separatorSegments,
  ).toBeUndefined();
  expect(segs[1][1].x).toBe(moved.regions[0].x + moved.regions[0].width);
  expect(moved.nodes.filter((n) => n.id !== 'controller')).toEqual(doc.nodes.filter((n) => n.id !== 'controller'));
});
