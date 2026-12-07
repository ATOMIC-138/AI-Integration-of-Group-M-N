import type { Point, RegionNode, StateMachineDocument, StateNode } from '../types/graph';
import { computeLabelSize, textWidth } from '../editor/umlGeometry';

export function proxySize(region: RegionNode) {
  const title = region.anonymous ? '' : (region.label ?? region.id);
  // Both canvases draw a circle. Include room below its centre for the caption.
  const radius = Math.max(region.collapsedRadius ?? 36, Math.ceil(Math.hypot(textWidth(title, 12) / 2 + 6, 16)));
  return { radius, width: 2 * radius, height: 2 * radius };
}

export function attachPort(doc: StateMachineDocument, node: StateNode): boolean {
  if (node.pseudostateKind !== 'entryPoint' && node.pseudostateKind !== 'exitPoint') return false;
  let frame = doc.regions.find((r) => r.id === node.regionId);
  while (frame?.role === 'orthogonal-region') {
    const parent = frame.parentId;
    frame = doc.regions.find((r) => r.id === parent);
  }
  if (!frame) return false;
  const cx = node.x + node.width / 2,
    cy = node.y + node.height / 2;
  const left = frame.x,
    right = left + frame.width,
    top = frame.y,
    bottom = top + frame.height;
  const x = Math.max(left, Math.min(cx, right)),
    y = Math.max(top, Math.min(cy, bottom));
  const candidates = [
    { x: left, y },
    { x: right, y },
    { x, y: top },
    { x, y: bottom },
  ];
  const distance = (p: Point) => Math.hypot(p.x - cx, p.y - cy);
  const nearest = candidates.sort((a, b) => distance(a) - distance(b))[0];
  node.x = nearest.x - node.width / 2;
  node.y = nearest.y - node.height / 2;
  return true;
}

// WP2 stores each divider on the later sibling. Keep its axis and the
// opening for the caption when a drag enlarges the enclosing frame.
export function refreshDividers(doc: StateMachineDocument, parent: RegionNode) {
  const children = doc.regions.filter((r) => r.parentId === parent.id && r.role === 'orthogonal-region');
  const sample = children.find((r) => r.separatorSegments?.length)?.separatorSegments?.[0];
  if (!sample || children.length < 2) return;
  const horizontal = sample[0].y === sample[1].y;
  const start = horizontal ? parent.x : Math.min(...children.map((r) => r.y));
  const end = horizontal ? parent.x + parent.width : parent.y + parent.height;
  const mid = (start + end) / 2;
  for (const r of children) {
    if (horizontal) {
      r.x = start;
      r.width = end - start;
    } else {
      r.y = start;
      r.height = end - start;
    }
    if (!r.separatorSegments?.length) continue;
    const size = !r.anonymous && r.label?.trim() ? computeLabelSize(r.label, 11) : null;
    const gap = size ? (horizontal ? size.width : size.height) / 2 + 5 : 0;
    const point = (t: number): Point => (horizontal ? { x: t, y: r.y } : { x: r.x, y: t });
    r.separatorSegments = (
      gap
        ? [
            [start, mid - gap],
            [mid + gap, end],
          ]
        : [[start, end]]
    )
      .filter(([a, b]) => b > a)
      .map(([a, b]) => [point(a), point(b)]);
  }
}
