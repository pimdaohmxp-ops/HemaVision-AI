import { visibleBox } from "./visibility";

import type {
  DetectionResult,
  VisualizationSettings,
} from "../../types/results";

import {
  DEFAULT_VISUALIZATION_SETTINGS,
} from "../../types/results";

import "./DetectionOverlay.css";


const CLASS_COLORS: Record<string, string> = {
  "band neutrophil": "#f59e0b",
  "basophil": "#8b5cf6",
  "blast cell": "#ef4444",
  "eosinophil": "#ec4899",
  "giant platelet": "#06b6d4",
  "lymphocyte": "#16a34a",
  "macrophage": "#92400e",
  "mast cell": "#6366f1",
  "monocyte": "#2563eb",
  "nrbc": "#db2777",
  "segmented neutrophil": "#0d9488",
};


export function getClassColor(
  className: string
): string {

  const key = className.trim().toLowerCase();

  return CLASS_COLORS[key] ?? "#64748b";
}


interface DetectionOverlayProps {

  imageUrl: string;

  imageWidth: number;
  imageHeight: number;

  result: DetectionResult;

  settings?: Partial<VisualizationSettings>;
}


export default function DetectionOverlay({

  imageUrl,
  imageWidth,
  imageHeight,
  result,
  settings,

}: DetectionOverlayProps) {

  const options = {
    ...DEFAULT_VISUALIZATION_SETTINGS,
    ...settings,
  };

  if (
    !Number.isFinite(imageWidth) ||
    !Number.isFinite(imageHeight) ||
    imageWidth <= 0 ||
    imageHeight <= 0
  ) {
    return (
      <div className="detection-overlay-error">
        Invalid image dimensions.
      </div>
    );
  }

  const visibleDetections = result.detections.filter(item => visibleBox(item, options.confidenceThreshold, imageWidth, imageHeight));

  const scale = Math.max(
    imageWidth,
    imageHeight
  );

  const fontSize = scale * 0.018;
  const labelHeight = fontSize * 1.6;
  const labelPadding = fontSize * 0.4;

  return (

    <div className="detection-overlay-container">

      <svg
        className="detection-overlay-svg"
        viewBox={`0 0 ${imageWidth} ${imageHeight}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Blood cell detection visualization"
      >

        <image
          href={imageUrl}
          x={0}
          y={0}
          width={imageWidth}
          height={imageHeight}
          preserveAspectRatio="xMidYMid meet"
        />

        {visibleDetections.map((detection) => {

          const { bbox } = detection;

          const color = getClassColor(
            detection.class_name
          );

          const x = Math.max(0, bbox.x1);
          const y = Math.max(0, bbox.y1);

          const width =
            Math.min(imageWidth, bbox.x2) - x;

          const height =
            Math.min(imageHeight, bbox.y2) - y;

          const labelParts: string[] = [];

          if (options.showLabels) {

            labelParts.push(
              detection.class_name
            );
          }

          if (options.showConfidence) {

            labelParts.push(
              `${(detection.confidence * 100).toFixed(1)}%`
            );
          }

          const label = labelParts.join(" ");

          const labelWidth = Math.min(
            imageWidth,
            label.length * fontSize * 0.62 +
              labelPadding * 2
          );

          const labelX = Math.max(
            0,
            Math.min(
              x,
              imageWidth - labelWidth
            )
          );

          const labelY =
            y >= labelHeight
              ? y - labelHeight
              : y;

          return (

            <g key={detection.id}>

              <title>
                {detection.class_name}
                {" — "}
                {(detection.confidence * 100).toFixed(2)}%
              </title>

              {options.showBoundingBoxes && (

                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />

              )}

              {label && (

                <g>

                  <rect
                    x={labelX}
                    y={labelY}
                    width={labelWidth}
                    height={labelHeight}
                    fill={color}
                    rx={fontSize * 0.15}
                  />

                  <text
                    x={labelX + labelPadding}
                    y={labelY + labelHeight * 0.7}
                    fill="#ffffff"
                    fontSize={fontSize}
                    fontWeight={600}
                    fontFamily="Arial, sans-serif"
                  >
                    {label}
                  </text>

                </g>

              )}

            </g>

          );

        })}

      </svg>

      <div className="detection-overlay-footer">

        <span>
          Visible detections:{" "}
          <strong>
            {visibleDetections.length}
          </strong>
          {" / "}
          {result.detections.length}
        </span>

        <span>
          Confidence threshold:{" "}
          <strong>
            {(options.confidenceThreshold * 100).toFixed(0)}%
          </strong>
        </span>

      </div>

    </div>

  );

}
