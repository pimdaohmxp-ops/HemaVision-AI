
import { useState } from "react";

import type {
  EvaluationReport,
  EvaluationMetrics,
} from "../../types/evaluation";

import type {
  AnalysisModule,
} from "../../types/results";

import {
  EVALUATION_METRIC_LABELS,
} from "../../types/evaluation";

import "./ModelComparison.css";

interface Props {
  module: AnalysisModule;
  reports: EvaluationReport[];
}

type MetricKey =
  | keyof EvaluationMetrics
  | "parameters"
  | "gflops";

interface MetricDefinition {
  key: MetricKey;
  label: string;
  lowerBetter: boolean;
}

const MODULE_METRICS: Record<
  AnalysisModule,
  MetricKey[]
> = {
  Detection: [
    "precision",
    "recall",
    "f1_score",
    "map50",
    "map50_95",
  ],

  Classification: [
    "accuracy",
    "macro_precision",
    "macro_recall",
    "macro_f1",
    "weighted_f1",
  ],

  Segmentation: [
    "precision",
    "recall",
    "box_map50",
    "box_map50_95",
    "mask_map50",
    "mask_map50_95",
    "mean_iou",
  ],

  "Auto Annotation": [
    "precision",
    "recall",
    "f1_score",
    "acceptance_rate",
    "correction_rate",
    "rejection_rate",
  ],
};

const RESOURCE_METRICS: MetricKey[] = [
  "parameters",
  "gflops",
  "inference_time_ms",
];

const LOWER_BETTER: MetricKey[] = [
  "parameters",
  "gflops",
  "inference_time_ms",
  "correction_rate",
  "rejection_rate",
];

function getMetricDefinition(
  key: MetricKey
): MetricDefinition {

  const labels: Partial<
    Record<MetricKey, string>
  > = {
    parameters: "Parameters",
    gflops: "GFLOPs",
  };

  return {
    key,
    label:
      labels[key] ??
      EVALUATION_METRIC_LABELS[key] ??
      key,

    lowerBetter:
      LOWER_BETTER.includes(key),
  };
}

function getMetricValue(
  report: EvaluationReport,
  key: MetricKey
): number | null {

  const value =
    key === "parameters"
      ? report.model.parameters
      : key === "gflops"
      ? report.model.gflops
      : report.metrics[key];

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return null;
  }

  if (
    !RESOURCE_METRICS.includes(key) &&
    value > 1
  ) {
    return null;
  }

  if (
    key === "parameters" &&
    !Number.isInteger(value)
  ) {
    return null;
  }

  return value;
}

function formatValue(
  value: number | null,
  key: MetricKey
): string {

  if (value === null) {
    return "—";
  }

  if (key === "parameters") {

    return value >= 1_000_000
      ? `${(value / 1_000_000).toFixed(3)} M`
      : value.toLocaleString();
  }

  if (key === "gflops") {
    return `${value.toFixed(2)} GFLOPs`;
  }

  if (key === "inference_time_ms") {
    return `${value.toFixed(2)} ms`;
  }

  return `${(value * 100).toFixed(2)}%`;
}

function sameValue(
  values: unknown[]
): boolean {

  return (
    new Set(
      values.map(
        (value) => JSON.stringify(value)
      )
    ).size <= 1
  );
}

function checkComparability(
  reports: EvaluationReport[],
  key: MetricKey
): string[] {

  if (reports.length < 2) {
    return [];
  }

  const warnings: string[] = [];

  if (
    !sameValue(
      reports.map(
        (report) => report.data_source
      )
    )
  ) {
    warnings.push(
      "Real and demo reports are mixed."
    );
  }

  if (
    key === "parameters" ||
    key === "gflops"
  ) {

    if (
      key === "gflops" &&
      (
        reports.some(
          (report) =>
            report.model.input_size === null
        ) ||
        !sameValue(
          reports.map(
            (report) =>
              report.model.input_size
          )
        )
      )
    ) {
      warnings.push(
        "Input sizes differ or are unknown."
      );
    }

    return warnings;
  }

  if (key === "inference_time_ms") {

    if (
      reports.some(
        (report) =>
          !report.protocol.hardware
      ) ||
      !sameValue(
        reports.map(
          (report) =>
            report.protocol.hardware
        )
      )
    ) {
      warnings.push(
        "Benchmark hardware differs or is unknown."
      );
    }

    if (
      reports.some(
        (report) =>
          report.model.input_size === null
      ) ||
      !sameValue(
        reports.map(
          (report) =>
            report.model.input_size
        )
      )
    ) {
      warnings.push(
        "Input sizes differ or are unknown."
      );
    }

    warnings.push(
      "Timing methodology, batch size and runtime must be verified."
    );

    return warnings;
  }

  if (
    !sameValue(
      reports.map(
        (report) =>
          report.dataset.dataset_name
      )
    )
  ) {
    warnings.push(
      "Dataset names differ."
    );
  }

  if (
    !sameValue(
      reports.map(
        (report) =>
          report.dataset.dataset_version
      )
    )
  ) {
    warnings.push(
      "Dataset versions differ."
    );
  }

  if (
    !sameValue(
      reports.map(
        (report) =>
          report.protocol.dataset_split
      )
    )
  ) {
    warnings.push(
      "Evaluation dataset splits differ."
    );
  }

  if (
    !sameValue(
      reports.map(
        (report) =>
          [...report.dataset.class_names].sort()
      )
    )
  ) {
    warnings.push(
      "Evaluated class sets differ."
    );
  }

  const splitCounts = reports.map(
    (report) => {

      switch (report.protocol.dataset_split) {

        case "train":
          return report.dataset.train_images;

        case "validation":
          return report.dataset.validation_images;

        case "test":
          return report.dataset.test_images;

        default:
          return null;
      }
    }
  );

  if (
    splitCounts.some(
      (count) => count === null
    ) ||
    !sameValue(splitCounts)
  ) {
    warnings.push(
      "Evaluation split sizes differ or are unknown."
    );
  }

  if (
    !sameValue(
      reports.map(
        (report) =>
          report.protocol.averaging
      )
    )
  ) {
    warnings.push(
      "Metric averaging methods differ."
    );
  }

  const operatingPointMetrics: MetricKey[] = [
    "precision",
    "recall",
    "f1_score",
    "acceptance_rate",
    "correction_rate",
    "rejection_rate",
  ];

  if (
    operatingPointMetrics.includes(key)
  ) {

    if (
      reports.some(
        (report) =>
          report.protocol.confidence_threshold === null
      ) ||
      !sameValue(
        reports.map(
          (report) =>
            report.protocol.confidence_threshold
        )
      )
    ) {
      warnings.push(
        "Confidence thresholds differ or are unknown."
      );
    }

    if (
      reports[0].module !== "Classification" &&
      (
        reports.some(
          (report) =>
            report.protocol.iou_threshold === null
        ) ||
        !sameValue(
          reports.map(
            (report) =>
              report.protocol.iou_threshold
          )
        )
      )
    ) {
      warnings.push(
        "IoU thresholds differ or are unknown."
      );
    }
  }

  if (
    reports[0].module === "Auto Annotation"
  ) {
    warnings.push(
      "Human review and annotation acceptance protocols require verification."
    );
  }

  return warnings;
}

export default function ModelComparison({
  module,
  reports,
}: Props) {

  const [metric, setMetric] =
    useState<MetricKey>("map50");

  const [excludedIds, setExcludedIds] =
    useState<string[]>([]);

  const [source, setSource] =
    useState<"real" | "demo">(reports.length > 0 && reports.every(r => r.data_source === "demo") ? "demo" : "real");

  const [confirmed, setConfirmed] =
    useState(false);

  const moduleReports = reports.filter(
    (report) =>
      report.module === module &&
      report.data_source === source
  );

  const selectedReports =
    moduleReports.filter(
      (report) =>
        !excludedIds.includes(
          report.report_id
        )
    );

  const metricKeys = [
    ...MODULE_METRICS[module],
    ...RESOURCE_METRICS,
  ];

  const availableMetrics =
    metricKeys.filter(
      (key) =>
        moduleReports.some(
          (report) =>
            getMetricValue(
              report,
              key
            ) !== null
        )
    );

  const activeMetric =
    availableMetrics.includes(metric)
      ? metric
      : availableMetrics[0] ??
        metricKeys[0];

  const definition =
    getMetricDefinition(activeMetric);

  const chartRows = selectedReports
    .map(
      (report) => ({
        report,
        value: getMetricValue(
          report,
          activeMetric
        ),
      })
    )
    .filter(
      (
        item
      ): item is {
        report: EvaluationReport;
        value: number;
      } => item.value !== null
    );

  const warnings = checkComparability(
    chartRows.map(
      (item) => item.report
    ),
    activeMetric
  );

  const canRank =
    confirmed &&
    warnings.length === 0 &&
    chartRows.length >= 2;

  const rankedRows = [...chartRows].sort(
    (a, b) =>
      canRank
        ? definition.lowerBetter
          ? a.value - b.value
          : b.value - a.value
        : a.report.model.model_name.localeCompare(
            b.report.model.model_name
          )
  );

  const bestValue =
    canRank
      ? rankedRows[0].value
      : null;

  const bestRows =
    bestValue === null
      ? []
      : rankedRows.filter(
          (row) =>
            row.value === bestValue
        );

  const scale =
    RESOURCE_METRICS.includes(
      activeMetric
    )
      ? Math.max(
          0.000001,
          ...chartRows.map(
            (row) => row.value
          )
        )
      : 1;

  function toggleReport(
    reportId: string
  ) {

    setConfirmed(false);

    setExcludedIds((previous) =>

      previous.includes(reportId)
        ? previous.filter(
            (id) => id !== reportId
          )
        : [...previous, reportId]
    );
  }

  const missingMetricCount =
    selectedReports.length -
    chartRows.length;

  const hasDemoReports =
    reports.some(
      (report) =>
        report.module === module &&
        report.data_source === "demo"
    );

  return (
    <section className="mc-panel">

      <div className="mc-header">

        <div>

          <h2>Model Comparison</h2>

          <p>
            {module}
            {" · "}
            Architecture benchmark
          </p>

        </div>

        <select
          aria-label="Evaluation data source"
          value={source}
          onChange={(event) => {

            setSource(
              event.target.value as
                "real" | "demo"
            );

            setExcludedIds([]);
            setConfirmed(false);
          }}
        >

          <option value="real">
            Reported Results
          </option>

          {hasDemoReports && (
            <option value="demo">
              Demo Data
            </option>
          )}

        </select>

      </div>

      {moduleReports.length === 0 ? (

        <div className="mc-empty">

          <span>▥</span>

          <h3>
            No model comparison data
          </h3>

          <p>
            Import evaluation reports for
            multiple models to compare
            their performance.
          </p>

        </div>

      ) : (

        <>

          <div className="mc-summary-grid">

            <div className="mc-summary-card">

              <span>Available Reports</span>

              <strong>
                {moduleReports.length}
              </strong>

            </div>

            <div className="mc-summary-card">

              <span>Selected Reports</span>

              <strong>
                {selectedReports.length}
              </strong>

            </div>

            <div className="mc-summary-card">

              <span>Best Selected Metric</span>

              <strong>
                {formatValue(
                  bestValue,
                  activeMetric
                )}
              </strong>

              <small>
                {bestRows.length > 0
                  ? bestRows.map(
                      (row) =>
                        row.report.model.model_name
                    ).join(", ")
                  : "Ranking not established"}
              </small>

            </div>

            <div className="mc-summary-card">

              <span>Protocol Review</span>

              <strong className="mc-status-text">

                {chartRows.length < 2
                  ? "Insufficient Data"
                  : warnings.length > 0
                  ? "Review Required"
                  : confirmed
                  ? "User Confirmed"
                  : "Awaiting Confirmation"}

              </strong>

            </div>

          </div>

          <div className="mc-selection">

            <div className="mc-section-heading">

              <h3>Select Model Reports</h3>

              <div>

                <button
                  type="button"
                  onClick={() => {
                    setExcludedIds([]);
                    setConfirmed(false);
                  }}
                >
                  Select All
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setExcludedIds(
                      moduleReports.map(
                        (report) =>
                          report.report_id
                      )
                    );
                    setConfirmed(false);
                  }}
                >
                  Clear
                </button>

              </div>

            </div>

            <div className="mc-model-grid">

              {moduleReports.map(
                (report) => (

                  <label
                    key={report.report_id}
                    className="mc-model-option"
                  >

                    <input
                      type="checkbox"
                      checked={
                        !excludedIds.includes(
                          report.report_id
                        )
                      }
                      onChange={() =>
                        toggleReport(
                          report.report_id
                        )
                      }
                    />

                    <div>

                      <strong>
                        {report.model.model_name}
                      </strong>

                      <span>
                        {report.model.version}
                        {" · "}
                        {report.protocol.dataset_split}
                      </span>

                      <small>
                        {report.dataset.dataset_name}
                        {" · "}
                        {report.dataset.dataset_version}
                      </small>

                    </div>

                  </label>

                )
              )}

            </div>

          </div>

          <div className="mc-controls">

            <label>

              Comparison Metric

              <select
                value={activeMetric}
                onChange={(event) => {

                  setMetric(
                    event.target.value as MetricKey
                  );

                  setConfirmed(false);
                }}
              >

                {metricKeys.map((key) => (

                  <option
                    key={key}
                    value={key}
                    disabled={
                      !availableMetrics.includes(
                        key
                      )
                    }
                  >
                    {getMetricDefinition(key).label}

                    {!availableMetrics.includes(key)
                      ? " — unavailable"
                      : ""}
                  </option>

                ))}

              </select>

            </label>

            <span className="mc-direction">

              {definition.lowerBetter
                ? "Lower is better"
                : "Higher is better"}

            </span>

          </div>

          {warnings.length > 0 && (

            <div className="mc-warning">

              <strong>
                Comparison limitations
              </strong>

              <ul>

                {warnings.map(
                  (warning) => (
                    <li key={warning}>
                      {warning}
                    </li>
                  )
                )}

              </ul>

              <p>
                Values are displayed for
                reference only. Automatic
                ranking is disabled.
              </p>

            </div>

          )}

          {warnings.length === 0 &&
            chartRows.length >= 2 && (

              <label className="mc-confirmation">

                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) =>
                    setConfirmed(
                      event.target.checked
                    )
                  }
                />

                <span>
                  I have verified that the
                  selected metric was measured
                  using comparable definitions
                  and evaluation conditions.
                </span>

              </label>

            )}

          <div className="mc-chart">

            <h3>
              {definition.label} Comparison
            </h3>

            {rankedRows.map((row) => {

              const isBest =
                canRank &&
                row.value === bestValue;

              return (
                <div
                  className="mc-chart-row"
                  key={row.report.report_id}
                >

                  <div className="mc-chart-label">

                    <span>

                      {row.report.model.model_name}

                      {" · "}

                      {row.report.model.version}

                      {isBest && (
                        <small className="mc-best">
                          Best metric
                        </small>
                      )}

                    </span>

                    <strong>

                      {formatValue(
                        row.value,
                        activeMetric
                      )}

                    </strong>

                  </div>

                  <div className="mc-chart-track">

                    <div
                      className={
                        isBest
                          ? "mc-chart-fill best"
                          : "mc-chart-fill"
                      }
                      style={{
                        width: `${
                          row.value /
                          scale *
                          100
                        }%`,
                      }}
                    />

                  </div>

                </div>
              );
            })}

            {rankedRows.length === 0 && (
              <div className="mc-no-data">
                No selected reports contain
                this metric.
              </div>
            )}

            <div className="mc-chart-scale">

              <span>0</span>

              <span>
                {formatValue(
                  scale,
                  activeMetric
                )}
              </span>

            </div>

            {missingMetricCount > 0 && (
              <p className="mc-note">
                {missingMetricCount} selected
                report(s) have no value for
                this metric.
              </p>
            )}

          </div>

          <div className="mc-section-heading">

            <h3>Detailed Benchmark Results</h3>

          </div>

          <div className="mc-table-scroll">

            <table className="mc-table">

              <thead>

                <tr>

                  <th>Model</th>
                  <th>Dataset Split</th>

                  {metricKeys.map((key) => (

                    <th key={key}>
                      {getMetricDefinition(key).label}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {selectedReports.map(
                  (report) => (

                    <tr key={report.report_id}>

                      <td>

                        <strong>
                          {report.model.model_name}
                        </strong>

                        <small>
                          {report.model.version}
                        </small>

                      </td>

                      <td>
                        {report.protocol.dataset_split}
                      </td>

                      {metricKeys.map((key) => {

                        const value =
                          getMetricValue(
                            report,
                            key
                          );

                        return (
                          <td
                            key={key}
                            className={
                              key === activeMetric
                                ? "mc-active-column"
                                : ""
                            }
                          >
                            {formatValue(
                              value,
                              key
                            )}
                          </td>
                        );
                      })}

                    </tr>

                  )
                )}

                {selectedReports.length === 0 && (

                  <tr>

                    <td
                      colSpan={
                        metricKeys.length + 2
                      }
                      className="mc-no-data"
                    >
                      Select model reports
                      to display results.
                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

          <p className="mc-note">

            Protocol checks are preliminary.
            Matching metadata does not prove
            that identical evaluation samples,
            preprocessing or metric implementations
            were used. Best metric does not
            necessarily mean best overall model.

          </p>

        </>

      )}

    </section>
  );
}
