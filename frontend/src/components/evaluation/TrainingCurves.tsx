
import { useMemo, useState } from "react";

import type {
  EvaluationReport,
  TrainingEpoch,
} from "../../types/evaluation";

import "./TrainingCurves.css";

interface Props {
  report: EvaluationReport | null;
}

type MetricKey = Exclude<
  keyof TrainingEpoch,
  "epoch"
>;

type ChartMode =
  | "loss"
  | "accuracy"
  | "precision_recall"
  | "map"
  | "mask_map";

interface Series {
  key: MetricKey;
  label: string;
  color: string;
}

interface ChartDefinition {
  id: ChartMode;
  label: string;
  percentage: boolean;
  series: Series[];
}

const CHARTS: ChartDefinition[] = [
  {
    id: "loss",
    label: "Loss",
    percentage: false,
    series: [
      {
        key: "train_loss",
        label: "Training Loss",
        color: "#0d9488",
      },
      {
        key: "validation_loss",
        label: "Validation Loss",
        color: "#3b82f6",
      },
    ],
  },
  {
    id: "accuracy",
    label: "Accuracy",
    percentage: true,
    series: [
      {
        key: "train_accuracy",
        label: "Training Accuracy",
        color: "#0d9488",
      },
      {
        key: "validation_accuracy",
        label: "Validation Accuracy",
        color: "#3b82f6",
      },
    ],
  },
  {
    id: "precision_recall",
    label: "Precision & Recall",
    percentage: true,
    series: [
      {
        key: "precision",
        label: "Precision",
        color: "#0d9488",
      },
      {
        key: "recall",
        label: "Recall",
        color: "#3b82f6",
      },
    ],
  },
  {
    id: "map",
    label: "mAP",
    percentage: true,
    series: [
      {
        key: "map50",
        label: "mAP@50",
        color: "#0d9488",
      },
      {
        key: "map50_95",
        label: "mAP@50–95",
        color: "#3b82f6",
      },
    ],
  },
  {
    id: "mask_map",
    label: "Mask mAP",
    percentage: true,
    series: [
      {
        key: "mask_map50",
        label: "Mask mAP@50",
        color: "#8b5cf6",
      },
      {
        key: "mask_map50_95",
        label: "Mask mAP@50–95",
        color: "#db2777",
      },
    ],
  },
];

function validValue(
  value: unknown,
  percentage: boolean
): value is number {

  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    (!percentage || value <= 1)
  );
}

function formatValue(
  value: unknown,
  percentage: boolean
): string {

  if (!validValue(value, percentage)) {
    return "—";
  }

  return percentage
    ? `${(value * 100).toFixed(2)}%`
    : value.toFixed(4);
}

export default function TrainingCurves({
  report,
}: Props) {

  const [mode, setMode] =
    useState<ChartMode>("loss");

  const [hiddenSeries, setHiddenSeries] =
    useState<MetricKey[]>([]);

  const [showBestEpoch, setShowBestEpoch] =
    useState(true);

  const [selectedIndex, setSelectedIndex] =
    useState(0);

  const history = useMemo(() => {

    const unique = new Map<
      number,
      TrainingEpoch
    >();

    for (
      const item of
      report?.training_history ?? []
    ) {

      if (
        item &&
        Number.isInteger(item.epoch) &&
        item.epoch >= 0
      ) {
        unique.set(item.epoch, item);
      }
    }

    return [...unique.values()].sort(
      (a, b) => a.epoch - b.epoch
    );

  }, [report]);

  const availableCharts = CHARTS.filter(
    (chart) =>
      chart.series.some(
        (series) =>
          history.some(
            (item) =>
              validValue(
                item[series.key],
                chart.percentage
              )
          )
      )
  );

  const activeChart =
    availableCharts.find(
      (chart) => chart.id === mode
    ) ?? availableCharts[0];

  if (
    !report ||
    history.length === 0 ||
    !activeChart
  ) {

    return (
      <section className="tc-panel">

        <div className="tc-header">
          <div>
            <h2>
              Training & Validation Curves
            </h2>
            <p>
              Model learning performance
            </p>
          </div>
        </div>

        <div className="tc-empty">
          <span>⌁</span>
          <h3>No training history available</h3>
          <p>
            Import epoch-level training
            results to display learning curves.
          </p>
        </div>

      </section>
    );
  }

  const availableSeries =
    activeChart.series.filter(
      (series) =>
        history.some(
          (item) =>
            validValue(
              item[series.key],
              activeChart.percentage
            )
        )
    );

  const visibleSeries =
    availableSeries.filter(
      (series) =>
        !hiddenSeries.includes(series.key)
    );

  const currentIndex = Math.min(
    selectedIndex,
    history.length - 1
  );

  const selectedEpoch =
    history[currentIndex];

  const bestEpoch =
    report.model.best_epoch;

  const minEpoch =
    history[0].epoch;

  const maxEpoch =
    history[history.length - 1].epoch;

  const epochRange = Math.max(
    1,
    maxEpoch - minEpoch
  );

  const values: number[] = [];

  for (const series of availableSeries) {

    for (const item of history) {

      const value = item[series.key];

      if (
        validValue(
          value,
          activeChart.percentage
        )
      ) {
        values.push(value);
      }
    }
  }

  const rawMax = Math.max(
    0.1,
    ...values
  );

  const yMax =
    activeChart.percentage
      ? 1
      : Math.max(
          0.1,
          Math.ceil(rawMax * 1.1 * 10) / 10
        );

  const width = 900;
  const height = 360;

  const left = 75;
  const right = 25;
  const top = 30;
  const bottom = 55;

  const plotWidth =
    width - left - right;

  const plotHeight =
    height - top - bottom;

  function xPosition(epoch: number) {

    return left +
      (
        (epoch - minEpoch) /
        epochRange
      ) * plotWidth;
  }

  function yPosition(value: number) {

    return top +
      (
        1 - value / yMax
      ) * plotHeight;
  }

  function buildPath(
    key: MetricKey
  ): string {

    let path = "";
    let connected = false;

    for (const item of history) {

      const value = item[key];

      if (
        !validValue(
          value,
          activeChart.percentage
        )
      ) {

        // Do not connect missing values.
        connected = false;
        continue;
      }

      const command =
        connected ? "L" : "M";

      path +=
        `${command} ` +
        `${xPosition(item.epoch)} ` +
        `${yPosition(value)} `;

      connected = true;
    }

    return path.trim();
  }

  function toggleSeries(
    key: MetricKey
  ) {

    setHiddenSeries((previous) =>

      previous.includes(key)
        ? previous.filter(
            (item) => item !== key
          )
        : [...previous, key]
    );
  }

  const yTicks = Array.from(
    { length: 6 },
    (_, index) =>
      yMax * index / 5
  );

  const xTicks = [
    ...new Set(
      Array.from(
        {
          length: Math.min(
            7,
            epochRange + 1
          ),
        },
        (_, index) =>
          Math.round(
            minEpoch +
            index *
            (maxEpoch - minEpoch) /
            Math.max(
              1,
              Math.min(7, epochRange + 1) - 1
            )
          )
      )
    ),
  ];

  const validationLossRows =
    history.filter(
      (item) =>
        validValue(
          item.validation_loss,
          false
        )
    );

  const minimumValidationLoss =
    validationLossRows.reduce<
      TrainingEpoch | null
    >(
      (best, item) =>
        best === null ||
        (item.validation_loss ?? Infinity) <
        (best.validation_loss ?? Infinity)
          ? item
          : best,
      null
    );

  const trainLoss =
    selectedEpoch.train_loss;

  const validationLoss =
    selectedEpoch.validation_loss;

  const lossGap =
    validValue(trainLoss, false) &&
    validValue(validationLoss, false)
      ? validationLoss - trainLoss
      : null;

  return (
    <section className="tc-panel">

      <div className="tc-header">

        <div>
          <h2>
            Training & Validation Curves
          </h2>

          <p>
            {report.model.model_name}
            {" · "}
            Epoch-level learning analysis
          </p>
        </div>

        <span className="tc-source">
          {report.data_source === "demo"
            ? "Demo Data"
            : "Reported Results"}
        </span>

      </div>

      <div className="tc-summary-grid">

        <div className="tc-summary-card">
          <span>Training Epochs</span>
          <strong>
            {report.model.training_epochs ?? "—"}
          </strong>
        </div>

        <div className="tc-summary-card">
          <span>Recorded Epochs</span>
          <strong>{history.length}</strong>
        </div>

        <div className="tc-summary-card">
          <span>Reported Best Epoch</span>
          <strong>{bestEpoch ?? "—"}</strong>
        </div>

        <div className="tc-summary-card">
          <span>Minimum Validation Loss</span>
          <strong>
            {formatValue(
              minimumValidationLoss
                ?.validation_loss,
              false
            )}
          </strong>
          <small>
            {minimumValidationLoss
              ? `Epoch ${minimumValidationLoss.epoch}`
              : "Unavailable"}
          </small>
        </div>

      </div>

      <div className="tc-tabs">

        {availableCharts.map((chart) => (

          <button
            type="button"
            key={chart.id}
            className={
              activeChart.id === chart.id
                ? "tc-tab active"
                : "tc-tab"
            }
            onClick={() => setMode(chart.id)}
          >
            {chart.label}
          </button>

        ))}

      </div>

      <div className="tc-chart-scroll">

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="tc-chart"
          role="img"
          aria-label={
            `${activeChart.label} by epoch`
          }
        >

          {yTicks.map((value, index) => (

            <g key={`y-${index}`}>

              <line
                x1={left}
                x2={width - right}
                y1={yPosition(value)}
                y2={yPosition(value)}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
              />

              <text
                x={left - 12}
                y={yPosition(value) + 4}
                textAnchor="end"
                className="tc-axis-label"
              >
                {activeChart.percentage
                  ? `${(value * 100).toFixed(0)}%`
                  : value.toFixed(2)}
              </text>

            </g>

          ))}

          {xTicks.map((epoch) => (

            <text
              key={`x-${epoch}`}
              x={xPosition(epoch)}
              y={height - bottom + 22}
              textAnchor="middle"
              className="tc-axis-label"
            >
              {epoch}
            </text>

          ))}

          <path
            d={
              `M ${left} ${top} ` +
              `V ${height - bottom} ` +
              `H ${width - right}`
            }
            fill="none"
            stroke="#94a3b8"
          />

          {showBestEpoch &&
            bestEpoch !== null &&
            Number.isFinite(bestEpoch) &&
            bestEpoch >= minEpoch &&
            bestEpoch <= maxEpoch && (

              <g>

                <line
                  x1={xPosition(bestEpoch)}
                  x2={xPosition(bestEpoch)}
                  y1={top}
                  y2={height - bottom}
                  stroke="#d97706"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />

                <text
                  x={xPosition(bestEpoch)}
                  y={top - 10}
                  textAnchor="middle"
                  fill="#b45309"
                  fontSize={11}
                >
                  Best: {bestEpoch}
                </text>

              </g>

            )}

          <line
            x1={xPosition(selectedEpoch.epoch)}
            x2={xPosition(selectedEpoch.epoch)}
            y1={top}
            y2={height - bottom}
            stroke="#64748b"
            strokeDasharray="3 5"
          />

          {visibleSeries.map((series) => {

            const selectedValue =
              selectedEpoch[series.key];

            return (
              <g key={series.key}>

                <path
                  d={buildPath(series.key)}
                  fill="none"
                  stroke={series.color}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {history.map((item) => {

                  const value =
                    item[series.key];

                  if (
                    !validValue(
                      value,
                      activeChart.percentage
                    )
                  ) {
                    return null;
                  }

                  return (
                    <circle
                      key={item.epoch}
                      cx={xPosition(item.epoch)}
                      cy={yPosition(value)}
                      r={history.length === 1 ? 4 : 1.5}
                      fill={series.color}
                    />
                  );
                })}

                {validValue(
                  selectedValue,
                  activeChart.percentage
                ) && (

                  <circle
                    cx={
                      xPosition(
                        selectedEpoch.epoch
                      )
                    }
                    cy={yPosition(selectedValue)}
                    r={5}
                    fill={series.color}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />

                )}

              </g>
            );
          })}

          <text
            x={left + plotWidth / 2}
            y={height - 10}
            textAnchor="middle"
            className="tc-axis-title"
          >
            Epoch
          </text>

          <text
            transform={
              `translate(18, ${
                top + plotHeight / 2
              }) rotate(-90)`
            }
            textAnchor="middle"
            className="tc-axis-title"
          >
            {activeChart.label}
          </text>

        </svg>

      </div>

      {visibleSeries.length === 0 && (
        <div className="tc-information">
          All chart series are hidden.
          Select a series to display it.
        </div>
      )}

      <div className="tc-legend">

        {availableSeries.map((series) => (

          <label key={series.key}>

            <input
              type="checkbox"
              checked={
                !hiddenSeries.includes(
                  series.key
                )
              }
              onChange={() =>
                toggleSeries(series.key)
              }
            />

            <span
              className="tc-legend-color"
              style={{
                backgroundColor:
                  series.color,
              }}
            />

            {series.label}

          </label>

        ))}

        <label>

          <input
            type="checkbox"
            checked={showBestEpoch}
            disabled={bestEpoch === null}
            onChange={(event) =>
              setShowBestEpoch(
                event.target.checked
              )
            }
          />

          Best Epoch

        </label>

      </div>

      <div className="tc-inspector">

        <div className="tc-inspector-header">

          <label htmlFor="tc-epoch-slider">
            Inspect Epoch
          </label>

          <strong>
            Epoch {selectedEpoch.epoch}
          </strong>

        </div>

        <input
          id="tc-epoch-slider"
          type="range"
          min={0}
          max={history.length - 1}
          step={1}
          value={currentIndex}
          disabled={history.length === 1}
          onChange={(event) =>
            setSelectedIndex(
              Number(event.target.value)
            )
          }
        />

        <div className="tc-inspector-grid">

          {availableSeries.map((series) => (

            <div
              className="tc-inspector-card"
              key={series.key}
            >

              <span>{series.label}</span>

              <strong
                style={{
                  color: series.color,
                }}
              >
                {formatValue(
                  selectedEpoch[series.key],
                  activeChart.percentage
                )}
              </strong>

            </div>

          ))}

        </div>

      </div>

      {activeChart.id === "loss" && (

        <div className="tc-analysis">

          <h3>Learning Behavior Review</h3>

          <div className="tc-analysis-row">

            <span>
              Validation − Training Loss
            </span>

            <strong>
              {lossGap === null
                ? "—"
                : lossGap.toFixed(4)}
            </strong>

          </div>

          <div className="tc-analysis-row">

            <span>
              Lowest Recorded Validation Loss
            </span>

            <strong>
              {minimumValidationLoss
                ? `Epoch ${minimumValidationLoss.epoch}`
                : "—"}
            </strong>

          </div>

          <p>
            A sustained increase in validation
            loss while training loss decreases
            may indicate overfitting. Compare
            loss definitions and evaluation
            metrics before drawing conclusions.
          </p>

        </div>

      )}

      <p className="tc-note">

        Curves represent reported training history.
        Missing values are not interpolated.
        The reported best epoch may be selected
        using a metric other than validation loss.

      </p>

    </section>
  );
}
