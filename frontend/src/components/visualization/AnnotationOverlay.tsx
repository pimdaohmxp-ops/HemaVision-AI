
import { useState } from "react";

import type {
  AnnotationResult,
  AnnotationItem,
  ReviewStatus,
  VisualizationSettings,
} from "../../types/results";

import {
  DEFAULT_VISUALIZATION_SETTINGS,
} from "../../types/results";

import {
  getClassColor,
} from "./DetectionOverlay";

import "./AnnotationOverlay.css";


interface AnnotationOverlayProps {

  imageUrl: string;

  imageWidth: number;
  imageHeight: number;

  result: AnnotationResult;

  settings?: Partial<VisualizationSettings>;

  onReviewChange?: (
    annotationId: number,
    status: ReviewStatus
  ) => void;

}


export default function AnnotationOverlay({

  imageUrl,
  imageWidth,
  imageHeight,
  result,
  settings,
  onReviewChange,

}: AnnotationOverlayProps) {


  const [selectedId, setSelectedId] =
    useState<number | null>(null);


  const [showRejected, setShowRejected] =
    useState(false);


  const options = {
    ...DEFAULT_VISUALIZATION_SETTINGS,
    ...settings,
  };


  const validDimensions =

    Number.isFinite(imageWidth) &&
    Number.isFinite(imageHeight) &&
    imageWidth > 0 &&
    imageHeight > 0;


  if (!validDimensions) {

    return (

      <div className="annotation-error">

        Invalid image dimensions.

      </div>

    );

  }


  const threshold = Number.isFinite(
    options.confidenceThreshold
  )

    ? Math.max(
        0,
        Math.min(1, options.confidenceThreshold)
      )

    : 0.2;


  const opacity = Number.isFinite(
    options.maskOpacity
  )

    ? Math.max(
        0,
        Math.min(1, options.maskOpacity)
      )

    : 0.4;


  const annotations = result.annotations;

  const pipelineCellMap = new Map(
    (result.cells ?? []).map(cell => [
      cell.cell_id,
      cell
    ])
  );

  const classificationThreshold =
    result.settings?.classification_threshold;

  const formatConfidence = (
    value: number | null | undefined
  ) => {
    return value == null || !Number.isFinite(value)
      ? "N/A"
      : `${(value * 100).toFixed(2)}%`;
  };

  const getConfidenceLevel = (item: AnnotationItem) => {
    const cell = pipelineCellMap.get(item.id);

    if (!cell || classificationThreshold == null) {
      return "Unavailable";
    }

    return cell.classification_confidence >=
      classificationThreshold
      ? "High Confidence"
      : "Low Confidence";
  };


  const pendingCount = annotations.filter(
    (item) => item.review_status === "pending"
  ).length;


  const approvedCount = annotations.filter(
    (item) => item.review_status === "approved"
  ).length;


  const rejectedCount = annotations.filter(
    (item) => item.review_status === "rejected"
  ).length;


  const isValidAnnotation = (
    item: AnnotationItem
  ) => {

    const { x1, y1, x2, y2 } = item.bbox;


    const validBox =

      [x1, y1, x2, y2].every(Number.isFinite) &&

      x2 > x1 &&
      y2 > y1 &&

      x2 > 0 &&
      y2 > 0 &&

      x1 < imageWidth &&
      y1 < imageHeight;


    const validPoints = item.points.every(
      (point) =>

        point.length === 2 &&
        point.every(Number.isFinite)

    );


    const validShape =

      item.shape_type === "polygon"

        ? item.points.length >= 3

        : item.shape_type === "rectangle" &&
          item.points.length === 2;


    return (

      validBox &&
      validPoints &&
      validShape &&

      Number.isFinite(item.confidence) &&

      item.confidence >= threshold &&
      item.confidence <= 1

    );

  };


  const visibleAnnotations = annotations.filter(
    (item) =>

      isValidAnnotation(item) &&

      (
        showRejected ||
        item.review_status !== "rejected"
      )

  );


  const selectedAnnotation =
    visibleAnnotations.find(
      (item) => item.id === selectedId
    );


  const fontSize =
    Math.max(imageWidth, imageHeight) * 0.018;


  const labelHeight = fontSize * 1.6;


  const vertexRadius =
    Math.max(imageWidth, imageHeight) * 0.0035;


  const updateReview = (
    id: number,
    status: ReviewStatus
  ) => {

    onReviewChange?.(id, status);

  };


  return (

    <section className="annotation-overlay">


      <div className="annotation-header">

        <div>

          <h3>Auto Annotation Workspace</h3>

          <p>
            AI-generated blood cell annotations
          </p>

        </div>


        <span className="annotation-type">

          {result.annotation_type === "polygon"

            ? "Polygon Annotation"

            : "Rectangle Annotation"}

        </span>

      </div>


      <div className="annotation-stat-grid">


        <div className="annotation-stat-card">

          <span>Total Annotations</span>

          <strong>{annotations.length}</strong>

        </div>


        <div className="annotation-stat-card">

          <span>Pending Review</span>

          <strong className="annotation-pending">

            {pendingCount}

          </strong>

        </div>


        <div className="annotation-stat-card">

          <span>Approved</span>

          <strong className="annotation-approved">

            {approvedCount}

          </strong>

        </div>


        <div className="annotation-stat-card">

          <span>Rejected</span>

          <strong className="annotation-rejected">

            {rejectedCount}

          </strong>

        </div>


      </div>


      <svg
        className="annotation-svg"
        viewBox={`0 0 ${imageWidth} ${imageHeight}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="AI-generated cell annotations"
      >


        <image
          href={imageUrl}
          x={0}
          y={0}
          width={imageWidth}
          height={imageHeight}
          preserveAspectRatio="xMidYMid meet"
          onClick={() => setSelectedId(null)}
        />


        {/* Layer 1: Annotation Shapes */}

        {visibleAnnotations.map((item) => {

          const color = getClassColor(
            item.class_name
          );


          const selected =
            item.id === selectedId;


          const { x1, y1, x2, y2 } =
            item.bbox;


          const x = Math.max(0, x1);
          const y = Math.max(0, y1);


          const width =
            Math.min(imageWidth, x2) - x;


          const height =
            Math.min(imageHeight, y2) - y;


          const points = item.points.map(

            ([px, py]) => `${px},${py}`

          ).join(" ");


          return (

            <g
              key={`shape-${item.id}`}
              className="annotation-shape"
              onClick={() => setSelectedId(item.id)}
              opacity={
                item.review_status === "rejected"
                  ? 0.35
                  : 1
              }
            >


              <title>

                #{item.id}

                {" | "}

                {item.label}

                {" | "}

                {(item.confidence * 100)
                  .toFixed(2)}%

                {" | "}

                {item.review_status}

              </title>


              {item.shape_type === "polygon" &&
                options.showMasks && (

                  <polygon
                    points={points}
                    fill={color}
                    fillOpacity={opacity}
                    stroke={color}
                    strokeWidth={selected ? 3 : 1.5}
                    vectorEffect="non-scaling-stroke"
                  />

              )}


              {options.showBoundingBoxes && (

                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  fill="transparent"
                  stroke={color}
                  strokeWidth={selected ? 3 : 1.5}
                  strokeDasharray={
                    item.shape_type === "polygon"
                      ? "5 3"
                      : undefined
                  }
                  vectorEffect="non-scaling-stroke"
                />

              )}


              {selected &&

                (
                  item.shape_type === "polygon"
                    ? options.showMasks
                    : options.showBoundingBoxes
                ) &&

                item.points.map(
                  ([px, py], index) => (

                    <circle
                      key={`${item.id}-point-${index}`}
                      cx={px}
                      cy={py}
                      r={vertexRadius}
                      fill="#ffffff"
                      stroke={color}
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />

                  )
                )

              }


            </g>

          );

        })}


        {/* Layer 2: Annotation Labels */}

        {visibleAnnotations.map((item) => {


          const labelParts: string[] = [];


          if (options.showLabels) {

            labelParts.push(
              `#${item.id} ${item.label}`
            );

          }


          if (options.showConfidence) {

            labelParts.push(

              `${(
                item.confidence * 100
              ).toFixed(1)}%`

            );

          }


          const label = labelParts.join(" ");


          if (!label) return null;


          const color = getClassColor(
            item.class_name
          );


          const labelWidth = Math.min(

            imageWidth,

            label.length * fontSize * 0.62 +
              fontSize * 0.8

          );


          const x = Math.max(

            0,

            Math.min(
              item.bbox.x1,
              imageWidth - labelWidth
            )

          );


          const y = Math.max(

            0,

            Math.min(
              item.bbox.y1 - labelHeight,
              imageHeight - labelHeight
            )

          );


          return (

            <g
              key={`label-${item.id}`}
              className="annotation-shape"
              onClick={() => setSelectedId(item.id)}
            >

              <rect
                x={x}
                y={y}
                width={labelWidth}
                height={labelHeight}
                rx={fontSize * 0.15}
                fill={color}
              />


              <text
                x={x + fontSize * 0.4}
                y={y + labelHeight * 0.7}
                fontSize={fontSize}
                fontWeight={600}
                fontFamily="Arial, sans-serif"
                fill="#ffffff"
              >

                {label}

              </text>

            </g>

          );

        })}


      </svg>


      <div className="annotation-toolbar">

        <span>

          Visible annotations:{" "}

          <strong>
            {visibleAnnotations.length}
          </strong>

          {" / "}

          {annotations.length}

        </span>


        <label>

          <input
            type="checkbox"
            checked={showRejected}
            onChange={(event) =>
              setShowRejected(event.target.checked)
            }
          />

          Show rejected annotations

        </label>

      </div>


      <div className="annotation-content">


        {selectedAnnotation && (

          <div className="annotation-selected">


            <h4>

              Selected Annotation #{selectedAnnotation.id}

            </h4>


            <div className="annotation-detail-grid">

              <div>

                <span>Cell Type</span>

                <strong>

                  {selectedAnnotation.label}

                </strong>

              </div>


              <div>

                <span>Classification Confidence</span>

                <strong>

                  {(
                    selectedAnnotation.confidence * 100
                  ).toFixed(2)}%

                </strong>

              </div>


              <div>

                <span>Detection Confidence</span>

                <strong>
                  {formatConfidence(
                    pipelineCellMap.get(
                      selectedAnnotation.id
                    )?.detection_confidence
                  )}
                </strong>

              </div>

              <div>
                <span>AI Confidence Level</span>

                <strong>
                  {getConfidenceLevel(selectedAnnotation)}
                </strong>
              </div>

              <div>
                <span>Human Review Status</span>

                <strong>
                  {selectedAnnotation.review_status}
                </strong>
              </div>

              <div>
                <span>Shape Type</span>

                <strong>

                  {selectedAnnotation.shape_type}

                </strong>

              </div>


              <div>

                <span>Number of Points</span>

                <strong>

                  {selectedAnnotation.points.length}

                </strong>

              </div>

            </div>


            <div className="annotation-actions">


              <button
                type="button"
                className="annotation-approve-button"
                disabled={!onReviewChange}
                onClick={() =>

                  updateReview(
                    selectedAnnotation.id,
                    "approved"
                  )

                }
              >

                Approve

              </button>


              <button
                type="button"
                className="annotation-reject-button"
                disabled={!onReviewChange}
                onClick={() =>

                  updateReview(
                    selectedAnnotation.id,
                    "rejected"
                  )

                }
              >

                Reject

              </button>


              <button
                type="button"
                className="annotation-reset-button"
                disabled={!onReviewChange}
                onClick={() =>

                  updateReview(
                    selectedAnnotation.id,
                    "pending"
                  )

                }
              >

                Reset Review

              </button>


            </div>


            {!onReviewChange && (

              <p className="annotation-note">

                Review controls are not connected yet.

              </p>

            )}


          </div>

        )}


        <h4>Annotation List</h4>

        <p className="annotation-confidence-note">
          Detection confidence describes object localization.
          Classification confidence describes predicted cell type.
          AI confidence is independent of human review status.
          {classificationThreshold != null && (
            <> Classification threshold: {
              formatConfidence(classificationThreshold)
            }.</>
          )}
        </p>


        <div className="annotation-table-wrapper">


          <table className="annotation-table">

            <thead>

              <tr>

                <th>ID</th>
                <th>Cell Label</th>
                <th>Detection</th>
                <th>Classification</th>
                <th>AI Confidence Level</th>
                <th>Shape</th>
                <th>Status</th>

              </tr>

            </thead>


            <tbody>


              {visibleAnnotations.map((item) => (

                <tr
                  key={item.id}
                  className={
                    item.id === selectedId
                      ? "annotation-row-selected"
                      : ""
                  }
                >

                  <td>

                    <button
                      type="button"
                      className="annotation-select-button"
                      onClick={() => setSelectedId(item.id)}
                      aria-pressed={item.id === selectedId}
                    >

                      #{item.id}

                    </button>

                  </td>


                  <td>

                    <span className="annotation-table-label">

                      <span
                        className="annotation-color-dot"
                        style={{
                          backgroundColor:
                            getClassColor(item.class_name),
                        }}
                      />

                      {item.label}

                    </span>

                  </td>


                  <td>
                    {formatConfidence(
                      pipelineCellMap.get(item.id)
                        ?.detection_confidence
                    )}
                  </td>

                  <td>
                    {formatConfidence(
                      pipelineCellMap.get(item.id)
                        ?.classification_confidence
                        ?? item.confidence
                    )}
                  </td>

                  <td>
                    <span className={
                      getConfidenceLevel(item) === "High Confidence"
                        ? "ai-confidence-high"
                        : getConfidenceLevel(item) === "Low Confidence"
                          ? "ai-confidence-low"
                          : "ai-confidence-unknown"
                    }>
                      {getConfidenceLevel(item)}
                    </span>
                  </td>


                  <td>{item.shape_type}</td>


                  <td>

                    <span
                      className={
                        `annotation-status ${item.review_status}`
                      }
                    >

                      {item.review_status}

                    </span>

                  </td>


                </tr>

              ))}


              {visibleAnnotations.length === 0 && (

                <tr>

                  <td colSpan={7}>

                    {annotations.length === 0
                      ? "No cells detected. No annotations are available for review."
                      : "No annotations match the current display settings."}

                  </td>

                </tr>

              )}


            </tbody>


          </table>


        </div>


        <div className="annotation-note">

          AI-generated annotations are preliminary
          labels and require human verification
          before use as training ground truth.

          <br />

          For research use only.

        </div>


      </div>


    </section>

  );

}
