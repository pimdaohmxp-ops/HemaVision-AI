import type { BoundingBox, Point } from "../../types/results";

export function visibleBox(item: { confidence: number; bbox: BoundingBox }, threshold: number, width: number, height: number): boolean {
  const { x1, y1, x2, y2 } = item.bbox;
  return Number.isFinite(item.confidence) && item.confidence >= threshold &&
    item.confidence <= 1 && [x1,y1,x2,y2].every(Number.isFinite) &&
    x2 > x1 && y2 > y1 && x2 > 0 && y2 > 0 && x1 < width && y1 < height;
}

export function visibleSegment(item: { confidence: number; bbox: BoundingBox; polygon: Point[] }, threshold: number, width: number, height: number): boolean {
  return visibleBox(item, threshold, width, height) && item.polygon.length >= 3 &&
    item.polygon.every(point => point.length === 2 && point.every(Number.isFinite));
}
