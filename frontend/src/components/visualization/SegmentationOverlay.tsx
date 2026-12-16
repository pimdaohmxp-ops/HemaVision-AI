import { visibleSegment } from "./visibility";

import type {
  SegmentationResult,
  VisualizationSettings,
} from "../../types/results";

import {
  DEFAULT_VISUALIZATION_SETTINGS,
} from "../../types/results";

import {
  getClassColor,
} from "./DetectionOverlay";

import "./SegmentationOverlay.css";


interface SegmentationOverlayProps {

  imageUrl: string;

  imageWidth: number;
  imageHeight: number;

  result: SegmentationResult;

  settings?: Partial<VisualizationSettings>;

}


export default function SegmentationOverlay({

  imageUrl,
  imageWidth,
  imageHeight,
  result,
  settings,

}: SegmentationOverlayProps) {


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

      <div className="segmentation-overlay-error">

        Invalid image dimensions.

      </div>

    );

  }


  const maskOpacity = Number.isFinite(
    options.maskOpacity
  )

    ? Math.max(
        0,
        Math.min(1, options.maskOpacity)
      )

    : 0.4;


  const confidenceThreshold =
    Number.isFinite(options.confidenceThreshold)

      ? Math.max(
          0,
          Math.min(
            1,
            options.confidenceThreshold
          )
        )

      : 0.2;


  const visibleSegments = result.segments.filter(item => visibleSegment(item, confidenceThreshold, imageWidth, imageHeight));

  const scale = Math.max(
    imageWidth,
    imageHeight
  );


  const fontSize = scale * 0.018;

  const labelHeight = fontSize * 1.6;

  const labelPadding = fontSize * 0.4;


  return (

    <section className="segmentation-overlay">


      <div className="segmentation-overlay-header">

        <div>

          <h3>Instance Segmentation</h3>

          <p>
            Whole-cell mask visualization
          </p>

        </div>

        <span className="segmentation-instance-count">

          {visibleSegments.length} Instances

        </span>

      </div>


      <svg
        className="segmentation-overlay-svg"
        viewBox={`0 0 ${imageWidth} ${imageHeight}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Blood cell instance segmentation"
      >


        <image
          href={imageUrl}
          x={0}
          y={0}
          width={imageWidth}
          height={imageHeight}
          preserveAspectRatio="xMidYMid meet"
        />


        {/* Layer 1: Segmentation Masks */}

        {options.showMasks &&

          visibleSegments.map((segment) => {

            const color = getClassColor(
              segment.class_name
            );


            const polygonPoints =
              segment.polygon.map(

                ([x, y]) => `${x},${y}`

              ).join(" ");


            return (

              <polygon
                key={`mask-${segment.id}`}
                points={polygonPoints}
                fill={color}
                fillOpacity={maskOpacity}
                stroke={color}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              >

                <title>

                  {segment.class_name}

                  {" | Confidence: "}

                  {(segment.confidence * 100)
                    .toFixed(2)}%

                  {" | Mask area: "}

                  {segment.mask_area_pixels
                    .toLocaleString()} px²

                </title>

              </polygon>

            );

          })

        }


        {/* Layer 2: Bounding Boxes */}

        {options.showBoundingBoxes &&

          visibleSegments.map((segment) => {

            const { x1, y1, x2, y2 } =
              segment.bbox;

            const color = getClassColor(
              segment.class_name
            );


            const x = Math.max(0, x1);
            const y = Math.max(0, y1);


            const width =
              Math.min(imageWidth, x2) - x;

            const height =
              Math.min(imageHeight, y2) - y;


            return (

              <rect
                key={`box-${segment.id}`}
                x={x}
                y={y}
                width={width}
                height={height}
                fill="none"
                stroke={color}
                strokeWidth={1.5}
                strokeDasharray="5 3"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />

            );

          })

        }


        {/* Layer 3: Class Labels */}

        {visibleSegments.map((segment) => {

          const color = getClassColor(
            segment.class_name
          );


          const labelParts: string[] = [];


          if (options.showLabels) {

            labelParts.push(
              segment.class_name
            );

          }


          if (options.showConfidence) {

            labelParts.push(

              `${(
                segment.confidence * 100
              ).toFixed(1)}%`

            );

          }


          const label = labelParts.join(" ");


          if (!label) {

            return null;

          }


          const labelWidth = Math.min(

            imageWidth,

            label.length * fontSize * 0.62 +
              labelPadding * 2

          );


          const x = Math.max(

            0,

            Math.min(
              segment.bbox.x1,
              imageWidth - labelWidth
            )

          );


          const preferredY =
            segment.bbox.y1 >= labelHeight

              ? segment.bbox.y1 - labelHeight

              : segment.bbox.y1;


          const y = Math.max(

            0,

            Math.min(
              preferredY,
              imageHeight - labelHeight
            )

          );


          return (

            <g
              key={`label-${segment.id}`}
              pointerEvents="none"
            >

              <rect
                x={x}
                y={y}
                width={labelWidth}
                height={labelHeight}
                fill={color}
                rx={fontSize * 0.15}
              />


              <text
                x={x + labelPadding}
                y={y + labelHeight * 0.7}
                fill="#ffffff"
                fontSize={fontSize}
                fontWeight={600}
                fontFamily="Arial, sans-serif"
              >

                {label}

              </text>

            </g>

          );

        })}


      </svg>


      <div className="segmentation-overlay-footer">

        <span>

          Visible instances:{" "}

          <strong>
            {visibleSegments.length}
          </strong>

          {" / "}

          {result.segments.length}

        </span>


        <span>

          Mask opacity:{" "}

          <strong>

            {(maskOpacity * 100).toFixed(0)}%

          </strong>

        </span>


        <span>

          Confidence threshold:{" "}

          <strong>

            {(confidenceThreshold * 100)
              .toFixed(0)}%

          </strong>

        </span>

      </div>


      {visibleSegments.length === 0 && (

        <div className="segmentation-empty">

          No valid segmentation instances
          above the selected confidence threshold.

        </div>

      )}


      <div className="segmentation-overlay-note">

        Masks represent predicted cell boundaries.

        Hover over a mask to view its class,
        confidence and pixel area.

        For research use only.

      </div>


    </section>

  );

}
