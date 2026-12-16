import CellStatistics from "./CellStatistics";
import { visibleBox, visibleSegment } from "./visibility";

import { useState } from "react";

import type {
  AnalysisResponse,
  VisualizationSettings,
  ReviewStatus,
} from "../../types/results";

import {
  DEFAULT_VISUALIZATION_SETTINGS,
} from "../../types/results";

import DetectionOverlay from "./DetectionOverlay";
import ClassificationResults from "./ClassificationResults";
import PredictionChart from "./PredictionChart";
import SegmentationOverlay from "./SegmentationOverlay";
import AnnotationOverlay from "./AnnotationOverlay";
import VisualizationControls from "./VisualizationControls";

import CellGallery from "./CellGallery";
import PipelineSummary from "./PipelineSummary";
import PipelineDistribution from "./PipelineDistribution";
import "./ResultsDashboard.css";


interface ResultsDashboardProps {
  response: AnalysisResponse;
  imageUrl: string;
  isDemo?: boolean;

  onReviewChange?: (
    annotationId: number,
    status: ReviewStatus
  ) => void;
}


interface SummaryItem {
  label: string;
  value: string | number;
}


function meanConfidence(
  items: { confidence: number }[]
): string {

  if (items.length === 0) {
    return "N/A";
  }

  const mean = items.reduce(
    (sum, item) => sum + item.confidence,
    0
  ) / items.length;

  return `${(mean * 100).toFixed(2)}%`;
}


export default function ResultsDashboard({

  response,
  imageUrl,
  isDemo = false,
  onReviewChange,

}: ResultsDashboardProps) {


  const minimumConfidence =
    (response.module === "Classification" ||
      response.module === "Auto Annotation")
      ? 0
      : response.settings.confidence;


  const [settings, setSettings] =
    useState<VisualizationSettings>({

      ...DEFAULT_VISUALIZATION_SETTINGS,

      confidenceThreshold:
        response.module === "Auto Annotation"
          ? 0
          : response.settings.confidence,

    });


  const displaySettings = {

    ...settings,

    confidenceThreshold: Math.max(
      settings.confidenceThreshold,
      minimumConfidence
    ),

  };


  const result = response.results;

  const image = response.image;


  if (
    response.status !== "success" ||
    !response.model_ready ||
    !result
  ) {

    return (

      <section className="results-dashboard">

        <div className="results-dashboard-header">

          <div>

            <h2>Analysis Status</h2>

            <p>{response.module}</p>

          </div>

          <span className="results-pending-status">

            Model Pending

          </span>

        </div>


        <div className="results-pending-panel">

          <h3>Image Received Successfully</h3>

          <p>{response.message}</p>

          <p>

            No AI predictions are available.
            Load the corresponding model to
            enable result visualization.

          </p>

        </div>


        <div className="results-image-info">

          <div>
            <span>Filename</span>
            <strong>{image.filename}</strong>
          </div>

          <div>
            <span>Resolution</span>
            <strong>
              {image.width} × {image.height}
            </strong>
          </div>

          <div>
            <span>Format</span>
            <strong>{image.format}</strong>
          </div>

          <div>
            <span>File Size</span>
            <strong>
              {image.size_mb.toFixed(4)} MB
            </strong>
          </div>

        </div>

      </section>

    );

  }


  const threshold =
    displaySettings.confidenceThreshold;


  const summary: SummaryItem[] = [];


  if (result.task === "detection") {

    const visible = result.detections.filter(
      (item) => visibleBox(item, threshold, image.width, image.height)
    );

    summary.push(

      {
        label: "Detected Cells",
        value: result.total_cells,
      },

      {
        label: "Visible Cells",
        value: visible.length,
      },

      {
        label: "Visible Classes",
        value: new Set(
          visible.map((item) => item.class_id)
        ).size,
      },

      {
        label: "Mean Visible Confidence",
        value: meanConfidence(visible),
      }

    );

  }


  if (result.task === "classification") {

    summary.push(

      {
        label: "Predicted Class",
        value: result.class_name,
      },

      {
        label: "Confidence",
        value:
          `${(result.confidence * 100).toFixed(2)}%`,
      },

      {
        label: "Model Classes",
        value: result.total_classes,
      },

      {
        label: "Display Acceptance",
        value:
          result.confidence >= threshold
            ? "Accepted"
            : "Below Threshold",
      }

    );

  }


  if (result.task === "segmentation") {

    const visible = result.segments.filter(
      (item) => visibleSegment(item, threshold, image.width, image.height)
    );

    const meanArea = visible.length > 0

      ? visible.reduce(
          (sum, item) =>
            sum + item.mask_area_pixels,
          0
        ) / visible.length

      : null;


    summary.push(

      {
        label: "Segmented Cells",
        value: result.total_cells,
      },

      {
        label: "Visible Instances",
        value: visible.length,
      },

      {
        label: "Mean Visible Mask Area",
        value:
          meanArea === null
            ? "N/A"
            : `${Math.round(meanArea).toLocaleString()} px²`,
      },

      {
        label: "Mean Visible Confidence",
        value: meanConfidence(visible),
      }

    );

  }


  if (result.task === "auto_annotation") {

    summary.push(

      {
        label: "Total Annotations",
        value: result.annotations.length,
      },

      {
        label: "Pending Review",
        value: result.annotations.filter(
          (item) =>
            item.review_status === "pending"
        ).length,
      },

      {
        label: "Approved",
        value: result.annotations.filter(
          (item) =>
            item.review_status === "approved"
        ).length,
      },

      {
        label: "Rejected",
        value: result.annotations.filter(
          (item) =>
            item.review_status === "rejected"
        ).length,
      }

    );

  }


  const noCellsDetected =
    (result.task === "detection" &&
      result.total_cells === 0) ||
    (result.task === "auto_annotation" &&
      result.total_annotations === 0);

  const supportsMasks =

    result.task === "segmentation" ||

    (
      result.task === "auto_annotation" &&
      result.annotation_type === "polygon"
    );


  const renderResult = () => {

    switch (result.task) {

      case "detection":

        return (

          <DetectionOverlay
            imageUrl={imageUrl}
            imageWidth={image.width}
            imageHeight={image.height}
            result={result}
            settings={displaySettings}
          />

        );


      case "classification":

        return (

          <>

            <ClassificationResults
                    result={{
                        ...result,

                        confidence_threshold: threshold,

                        accepted: result.confidence >= threshold,
                    }} imageUrl={imageUrl}            />

            <PredictionChart
              result={result}
            />

          </>

        );


      case "segmentation":

        return (

          <SegmentationOverlay
            imageUrl={imageUrl}
            imageWidth={image.width}
            imageHeight={image.height}
            result={result}
            settings={displaySettings}
          />

        );


      case "auto_annotation":

        return (

          <AnnotationOverlay
            imageUrl={imageUrl}
            imageWidth={image.width}
            imageHeight={image.height}
            result={result}
            settings={displaySettings}
            onReviewChange={onReviewChange}
          />

        );

    }

  };

  const visibleItems =
    result.task === "detection"
      ? result.detections.filter((item) =>
          visibleBox(
            item,
            threshold,
            image.width,
            image.height
          )
        )
      : result.task === "segmentation"
        ? result.segments.filter((item) =>
            visibleSegment(
              item,
              threshold,
              image.width,
              image.height
            )
          )
        : [];
  

  const classCounts = new Map<string, number>();


  for (const item of visibleItems) {

    classCounts.set(

      item.class_name,

      (classCounts.get(item.class_name) ?? 0) + 1

    );

  }


  const distribution = [...classCounts.entries()]
    .sort((a, b) => b[1] - a[1]);


  return (

    <section className="results-dashboard">


      <div className="results-dashboard-header">

        <div>

          <h2>Analysis Results</h2>

          <p>
            HemaVision AI — {response.module}
          </p>

        </div>


        <span className={
          isDemo
            ? "results-demo-status"
            : noCellsDetected
              ? "results-pending-status"
              : "results-success-status"
        }>

          {isDemo
            ? "Demo Data"
            : noCellsDetected
               ? "No Cells Detected"
               : "Analysis Completed"}

        </span>

      </div>


      {isDemo && (

        <div className="results-demo-warning">

          Demonstration data only.
          These are not real AI predictions.

        </div>

      )}


      <div className="results-summary-grid">

        {summary.map((item) => (

          <div
            className="results-summary-card"
            key={item.label}
          >

            <span>{item.label}</span>

            <strong>{item.value}</strong>

          </div>

        ))}

      </div>


      {!isDemo && result.task === "auto_annotation" && (
        <PipelineSummary result={result} />
      )}

      {!isDemo && result.task === "auto_annotation" && (
        <CellGallery result={result} />
      )}

      {!isDemo && result.task === "auto_annotation" && (
        <PipelineDistribution result={result} />
      )}

      <div className="results-dashboard-layout">


        <div className="results-main-column">


          {renderResult()}

          {result.task === "detection" && (
            <CellStatistics
              result={{ ...result, detections: result.detections.filter(item => visibleBox(item, threshold, image.width, image.height)) }}
              confidenceThreshold={threshold}
            />
          )}


          {(
            result.task === "detection" ||
            result.task === "segmentation"
          ) && (

            <section className="results-distribution">

              <h3>Visible Cell Distribution</h3>

              <p>

                Based on the current display
                confidence threshold.

              </p>


              {distribution.map(([name, count]) => {

                const percentage =
                  count / visibleItems.length * 100;

                return (

                  <div
                    key={name}
                    className="results-distribution-item"
                  >

                    <div className="results-distribution-label">

                      <span>{name}</span>

                      <strong>

                        {count} ({percentage.toFixed(1)}%)

                      </strong>

                    </div>


                    <div className="results-bar-track">

                      <div
                        className="results-bar-fill"
                        style={{
                          width: `${percentage}%`,
                        }}
                      />

                    </div>

                  </div>

                );

              })}


              {distribution.length === 0 && (

                <p>No visible cells.</p>

              )}

            </section>

          )}


        </div>


        <aside className="results-side-column">


          <VisualizationControls

            module={response.module}

            settings={displaySettings}

            onChange={setSettings}

            minimumConfidence={minimumConfidence}

            supportsMasks={supportsMasks}

          />


          <section className="results-metadata">

            <h3>Image Information</h3>


            <div className="results-image-info">

              <div>

                <span>Filename</span>

                <strong>{image.filename}</strong>

              </div>


              <div>

                <span>Resolution</span>

                <strong>

                  {image.width} × {image.height} px

                </strong>

              </div>


              <div>

                <span>Image Format</span>

                <strong>{image.format}</strong>

              </div>


              <div>

                <span>Color Mode</span>

                <strong>{image.mode}</strong>

              </div>


              <div>

                <span>File Size</span>

                <strong>

                  {image.size_mb.toFixed(4)} MB

                </strong>

              </div>

            </div>

          </section>


          <section className="results-metadata">

            <h3>Inference Settings</h3>


            <div className="results-image-info">

              <div>

                <span>
                  {result.task === "auto_annotation"
                    ? "Detection Confidence Threshold"
                    : "Confidence Threshold"}
                </span>

                <strong>

                  {(
                    response.settings.confidence * 100
                  ).toFixed(1)}%

                </strong>

              </div>


              {result.task !== "classification" && (

                <div>

                  <span>IoU Threshold</span>

                  <strong>

                    {(
                      response.settings.iou * 100
                    ).toFixed(1)}%

                  </strong>

                </div>

              )}

            </div>

          </section>


        </aside>


      </div>


      <div className="results-dashboard-note">

        HemaVision AI is a research prototype.

        Model predictions require appropriate
        verification and are not intended for
        clinical diagnosis.

      </div>


    </section>

  );

}
