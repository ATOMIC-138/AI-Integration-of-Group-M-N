/** "Export SVG": the diagram as a standalone file, drawn by the canvas's own components. */
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { VisibleGraph } from '../types/graph';
import { contentBoxes, drawEdges, type Box } from './geometry';
import { ArrowMarkers, compositeNameBox, UML_THEME, UmlDiagram } from './UmlShapes';
import { computeNodeLabelBox, computeRegionLabelBox } from './umlGeometry';

const PADDING = 24;
// Characters XML 1.0 cannot carry at all, even escaped (imported names may hold them).
const NOT_XML = /[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

/** Everything that gets drawn, including names that stick out of their shapes. */
export function diagramBounds(graph: VisibleGraph): Box {
  const boxes: Box[] = [...contentBoxes(graph)];
  for (const node of graph.nodes) {
    const name = node.kind === 'state' ? computeNodeLabelBox(node) : null;
    if (name) boxes.push(name);
  }
  for (const region of graph.regions) {
    const name =
      region.role === 'orthogonal-region'
        ? computeRegionLabelBox(region)
        : region.role === 'composite'
          ? compositeNameBox(region, graph.nodes)
          : null;
    if (name) boxes.push(name);
  }
  if (boxes.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  return {
    x: left,
    y: top,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - left,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - top,
  };
}

export function exportSvg(graph: VisibleGraph): string {
  const content = diagramBounds(graph);
  const page = {
    x: Math.floor(content.x - PADDING),
    y: Math.floor(content.y - PADDING),
    width: Math.ceil(content.width + PADDING * 2),
    height: Math.ceil(content.height + PADDING * 2),
  };
  const markup = renderToStaticMarkup(
    h(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: `${page.x} ${page.y} ${page.width} ${page.height}`,
        width: page.width,
        height: page.height,
        role: 'img',
        'aria-label': 'UML State Machine Diagram',
      },
      h('title', null, 'UML State Machine Diagram'),
      h('defs', null, h(ArrowMarkers)),
      h('rect', { ...page, fill: UML_THEME.surface }),
      h(UmlDiagram, { graph, edges: drawEdges(graph) }),
    ),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n${markup.replace(NOT_XML, '')}\n`;
}
