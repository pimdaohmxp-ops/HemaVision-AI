
import { useState } from "react";

import type {
  ClassificationResult,
} from "../../types/results";

import {
  getClassColor,
} from "./DetectionOverlay";

import "./PredictionChart.css";


interface PredictionChartProps {
  result: ClassificationResult;
}


export default function PredictionChart({
  result,
}: PredictionChartProps) {

  const [showAll, setShowAll] =
    useState(false);


  const predictions = [
    ...result.class_probabilities,
  ]

    .filter(
      (prediction) =>
        Number.isFinite(prediction.confidence) &&
        prediction.confidence >= 0 &&
        prediction.confidence <= 1
    )

    .sort(
      (a, b) => b.confidence - a.confidence
    );


  const topFive = predictions.slice(0, 5);


  const visiblePredictions = showAll
    ? predictions
    : topFive;


  const totalProbability = predictions.reduce(
    (sum, prediction) =>
      sum + prediction.confidence,
    0
  );


  const topFiveProbability = topFive.reduce(
    (sum, prediction) =>
      sum + prediction.confidence,
    0
  );


  const remainingProbability =
    Math.max(
      0,
      totalProbability - topFiveProbability
    );


  const confidenceGap =
    predictions.length >= 2

      ? (
          predictions[0].confidence -
          predictions[1].confidence
        ) * 100

      : null;


  const validDistribution =
    predictions.length === result.total_classes &&

    new Set(
      predictions.map(
        (prediction) => prediction.class_id
      )
    ).size === predictions.length &&

    Math.abs(totalProbability - 1) <= 0.001;


  if (predictions.length === 0) {

    return (

      <div className="prediction-chart-empty">

        No valid classification predictions
        available.

      </div>

    );

  }


  return (

    <section className="prediction-chart">


      <div className="prediction-chart-header">

        <div>

          <h3>

            {showAll
              ? "All Class Predictions"
              : "Top 5 Predictions"}

          </h3>

          <p>

            Ranked classification confidence scores

          </p>

        </div>


        <div className="prediction-view-toggle">

          <button
            type="button"
            className={
              !showAll ? "active" : ""
            }
            aria-pressed={!showAll}
            onClick={() => setShowAll(false)}
          >

            Top 5

          </button>


          <button
            type="button"
            className={
              showAll ? "active" : ""
            }
            aria-pressed={showAll}
            onClick={() => setShowAll(true)}
          >

            All Classes

          </button>

        </div>

      </div>


      <div className="prediction-chart-list">


        {visiblePredictions.map(
          (prediction, index) => {

            const color = getClassColor(
              prediction.class_name
            );

            const percentage =
              prediction.confidence * 100;

            return (

              <div
                key={prediction.class_id}
                className={
                  index === 0

                    ? "prediction-item top-prediction"

                    : "prediction-item"
                }
              >


                <div className="prediction-item-header">


                  <span className="prediction-rank">

                    {index + 1}

                  </span>


                  <div className="prediction-name-group">

                    <span
                      className="prediction-color-dot"
                      style={{
                        backgroundColor: color,
                      }}
                    />

                    <span className="prediction-class-name">

                      {prediction.class_name}

                    </span>


                    {index === 0 && (

                      <span className="prediction-top-label">

                        Top Prediction

                      </span>

                    )}

                  </div>


                  <strong className="prediction-score">

                    {percentage.toFixed(2)}%

                  </strong>


                </div>


                <div
                  className="prediction-bar-track"
                  role="progressbar"
                  aria-label={prediction.class_name}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentage}
                >

                  <div
                    className="prediction-bar-fill"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: color,
                    }}
                  />

                </div>


              </div>

            );

          }
        )}


      </div>


      <div className="prediction-chart-scale">

        <span>0%</span>
        <span>25%</span>
        <span>50%</span>
        <span>75%</span>
        <span>100%</span>

      </div>


      <div className="prediction-summary-grid">


        <div className="prediction-summary-card">

          <span>Top-5 Probability</span>

          <strong>

            {validDistribution
              ? `${(
                  topFiveProbability * 100
                ).toFixed(2)}%`
              : "N/A"}

          </strong>

        </div>


        <div className="prediction-summary-card">

          <span>Remaining Classes</span>

          <strong>

            {validDistribution
              ? `${(
                  remainingProbability * 100
                ).toFixed(2)}%`
              : "N/A"}

          </strong>

        </div>


        <div className="prediction-summary-card">

          <span>Top-1 / Top-2 Gap</span>

          <strong>

            {confidenceGap === null
              ? "N/A"
              : `${confidenceGap.toFixed(2)} pp`}

          </strong>

        </div>


        <div className="prediction-summary-card">

          <span>Total Model Classes</span>

          <strong>

            {result.total_classes}

          </strong>

        </div>


      </div>


      {!validDistribution && (

        <div className="prediction-warning">

          The probability distribution is
          incomplete or invalid.

          Aggregate probability statistics
          are unavailable.

        </div>

      )}


      <div className="prediction-chart-note">

        Showing {visiblePredictions.length} of{" "}
        {result.total_classes} model classes.

        <br />

        Confidence scores are model outputs,
        not guaranteed probabilities of
        correct classification.

        <br />

        pp = percentage points.

      </div>


    </section>

  );

}
