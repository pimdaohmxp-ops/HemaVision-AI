
import type {
  ClassificationResult,
} from "../../types/results";

import {
  getClassColor,
} from "./DetectionOverlay";

import "./ClassificationResults.css";


interface ClassificationResultsProps {

  imageUrl: string;

  result: ClassificationResult;

  confidenceThreshold?: number;

}


export default function ClassificationResults({

  imageUrl,
  result,
  confidenceThreshold,

}: ClassificationResultsProps) {


  const threshold =
    confidenceThreshold ??
    result.confidence_threshold;


  const confidence = result.confidence;


  const validConfidence =
    Number.isFinite(confidence) &&
    confidence >= 0 &&
    confidence <= 1;


  const validThreshold =
    Number.isFinite(threshold) &&
    threshold >= 0 &&
    threshold <= 1;


  if (!validConfidence || !validThreshold) {

    return (

      <div className="classification-error">

        Invalid classification confidence
        or threshold.

      </div>

    );

  }


  const accepted =
    confidence >= threshold;


  const confidencePercent =
    confidence * 100;


  const classColor = getClassColor(
    result.class_name
  );


  return (

    <section className="classification-results">


      <div className="classification-header">

        <div>

          <h3>Cell Classification Results</h3>

          <p>
            Single-cell blood cell classification
          </p>

        </div>


        <span
          className={
            accepted
              ? "classification-badge accepted"
              : "classification-badge rejected"
          }
        >

          {accepted
            ? "Accepted"
            : "Below Threshold"}

        </span>

      </div>


      <div className="classification-main">


        <div className="classification-image-panel">

          <img
            src={imageUrl}
            alt="Input blood cell"
            className="classification-image"
          />

          <span>Original Input Image</span>

        </div>


        <div className="classification-prediction">


          <span className="classification-label">

            Predicted Cell Type

          </span>


          <div
            className="classification-class-name"
            style={{ color: classColor }}
          >

            <span
              className="classification-color-dot"
              style={{
                backgroundColor: classColor,
              }}
            />

            {result.class_name}

          </div>


          <span className="classification-label">

            Prediction Confidence

          </span>


          <div className="classification-confidence">

            {confidencePercent.toFixed(2)}%

          </div>


          <div
            className="classification-confidence-track"
            role="progressbar"
            aria-label="Prediction confidence"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={confidencePercent}
          >

            <div
              className="classification-confidence-bar"
              style={{
                width: `${confidencePercent}%`,
                backgroundColor: classColor,
              }}
            />

            <div
              className="classification-threshold-marker"
              style={{
                left: `${threshold * 100}%`,
              }}
              title={
                `Threshold: ${(
                  threshold * 100
                ).toFixed(0)}%`
              }
            />

          </div>


          <div className="classification-scale">

            <span>0%</span>

            <span>50%</span>

            <span>100%</span>

          </div>


        </div>

      </div>


      <div className="classification-stat-grid">


        <div className="classification-stat-card">

          <span>Target Classes</span>

          <strong>
            {result.total_classes}
          </strong>

        </div>


        <div className="classification-stat-card">

          <span>Confidence Threshold</span>

          <strong>
            {(threshold * 100).toFixed(0)}%
          </strong>

        </div>


        <div className="classification-stat-card">

          <span>Predicted Class ID</span>

          <strong>
            {result.class_id}
          </strong>

        </div>


        <div className="classification-stat-card">

          <span>Analysis Type</span>

          <strong className="classification-small-value">

            Single-cell

          </strong>

        </div>


      </div>


      {!accepted && (

        <div
          className="classification-warning"
          role="status"
        >

          <strong>
            Low Confidence Prediction
          </strong>

          <p>

            The prediction confidence is below
            the selected threshold. Manual
            verification is recommended.

          </p>

        </div>

      )}


      <div className="classification-note">

        For research use only.
        Prediction confidence does not represent
        clinical diagnostic certainty.

      </div>


    </section>

  );

}
