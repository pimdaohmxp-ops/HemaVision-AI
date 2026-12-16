
import { useMemo, useState } from "react";

import type {
  EvaluationReport,
  EvaluationCurve,
  CurvePoint,
} from "../../types/evaluation";

import "./PerformanceCurves.css";

interface Props {
  report: EvaluationReport | null;
}

type CurveType = EvaluationCurve["curve_type"];

const CURVE_DEFINITIONS: {
  id: CurveType;
  label: string;
  xLabel: string;
  yLabel: string;
}[] = [
  {
    id: "precision_recall",
    label: "Precision–Recall",
    xLabel: "Recall",
    yLabel: "Precision",
  },
  {
    id: "f1_confidence",
    label: "F1–Confidence",
    xLabel: "Confidence Threshold",
    yLabel: "F1-score",
  },
  {
    id: "precision_confidence",
    label: "Precision–Confidence",
    xLabel: "Confidence Threshold",
    yLabel: "Precision",
  },
  {
    id: "recall_confidence",
    label: "Recall–Confidence",
    xLabel: "Confidence Threshold",
    yLabel: "Recall",
  },
];

const COLORS = [
  "#155e68",
  "#2563eb",
  "#16a34a",
  "#d97706",
  "#9333ea",
  "#db2777",
  "#0891b2",
  "#dc2626",
  "#4f46e5",
  "#92400e",
  "#64748b",
  "#0d9488",
];

interface PreparedCurve {
  id: string;
  name: string;
  className: string | null;
  type: CurveType;
  points: CurvePoint[];
  color: string;
}

function validUnitNumber(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

function formatPercentage(
  value: number | null
): string {

  return value === null
    ? "—"
    : `${(value * 100).toFixed(2)}%`;
}

function nearestPoint(
  points: CurvePoint[],
  x: number
): CurvePoint | null {

  if (points.length === 0) {
    return null;
  }

  return points.reduce(
    (nearest, point) =>
      Math.abs(point.x - x) <
      Math.abs(nearest.x - x)
        ? point
        : nearest
  );
}

function maximumPoint(
  points: CurvePoint[]
): CurvePoint | null {

  if (points.length === 0) {
    return null;
  }

  return points.reduce(
    (best, point) =>
      point.y > best.y
        ? point
        : best
  );
}

export default function PerformanceCurves({
  report,
}: Props) {

  const [mode, setMode] =
    useState<CurveType>("f1_confidence");

  const [selectedClass, setSelectedClass] =
    useState("__all__");

  const [hiddenCurves, setHiddenCurves] =
    useState<string[]>([]);

  const [inspectX, setInspectX] =
    useState(0.5);

  const [showMaximum, setShowMaximum] =
    useState(true);

  const curves = useMemo(() => {

    const result: PreparedCurve[] = [];

    for (
      const [index, curve] of
      (report?.curves ?? []).entries()
    ) {

      if (
        !curve ||
        typeof curve.name !== "string" ||
        !Array.isArray(curve.points) ||
        !CURVE_DEFINITIONS.some(
          (item) =>
            item.id === curve.curve_type
        )
      ) {
        continue;
      }

      const points = curve.points
        .filter(
          (point) =>
            point &&
            validUnitNumber(point.x) &&
            validUnitNumber(point.y)
        )
        .map(
          (point) => ({
            x: point.x,
            y: point.y,
          })
        )
        .sort(
          (a, b) => a.x - b.x
        );

      if (points.length === 0) {
        continue;
      }

      result.push({
        id: `${curve.curve_type}-${index}`,
        name: curve.name,
        className:
          typeof curve.class_name === "string"
            ? curve.class_name
            : null,
        type: curve.curve_type,
        points,
        color: COLORS[index % COLORS.length],
      });
    }

    return result;

  }, [report]);

  const availableTypes =
    CURVE_DEFINITIONS.filter(
      (definition) =>
        curves.some(
          (curve) =>
            curve.type === definition.id
        )
    );

  const activeDefinition =
    availableTypes.find(
      (definition) =>
        definition.id === mode
    ) ?? availableTypes[0];

  if (
    !report ||
    curves.length === 0 ||
    !activeDefinition
  ) {

    return (
      <section className="pfc-panel">

        <div className="pfc-header">
          <div>
            <h2>Performance Curves</h2>
            <p>Confidence threshold analysis</p>
          </div>
        </div>

        <div className="pfc-empty">

          <span>⌁</span>

          <h3>No performance curves available</h3>

          <p>
            Import numerical precision, recall
            and confidence curve data.
          </p>

        </div>

      </section>
    );
  }

  const activeType =
    activeDefinition.id;

  const typeCurves =
    curves.filter(
      (curve) =>
        curve.type === activeType
    );

  const classOptions = [
    ...new Set(
      typeCurves
        .map((curve) => curve.className)
        .filter(
          (name): name is string =>
            name !== null
        )
    ),
  ].sort();

  const hasAggregate =
    typeCurves.some(
      (curve) => curve.className === null
    );

  const activeClass =
    selectedClass === "__all__" ||
    (
      selectedClass === "__aggregate__" &&
      hasAggregate
    ) ||
    classOptions.includes(selectedClass)
      ? selectedClass
      : "__all__";

  const filteredCurves =
    typeCurves.filter((curve) => {

      if (activeClass === "__all__") {
        return true;
      }

      if (activeClass === "__aggregate__") {
        return curve.className === null;
      }

      return curve.className === activeClass;
    });

  const visibleCurves =
    filteredCurves.filter(
      (curve) =>
        !hiddenCurves.includes(curve.id)
    );

  const aggregateF1Curves =
    curves.filter(
      (curve) =>
        curve.type === "f1_confidence" &&
        curve.className === null
    );

  const selectedClassF1Curves =
    curves.filter(
      (curve) =>
        curve.type === "f1_confidence" &&
        curve.className === activeClass
    );

  // Do not combine different class curves
  // to manufacture an aggregate F1 curve.

  const referenceCandidates =
    activeClass === "__all__" ||
    activeClass === "__aggregate__"
      ? aggregateF1Curves
      : selectedClassF1Curves;

  const referenceCurve =
    referenceCandidates.length === 1
      ? referenceCandidates[0]
      : null;

  const bestPoint = referenceCurve
    ? maximumPoint(referenceCurve.points)
    : null;

  const width = 900;
  const height = 420;

  const left = 70;
  const right = 30;
  const top = 35;
  const bottom = 60;

  const plotWidth =
    width - left - right;

  const plotHeight =
    height - top - bottom;

  function xPosition(x: number) {
    return left + x * plotWidth;
  }

  function yPosition(y: number) {
    return top + (1 - y) * plotHeight;
  }

  function buildPath(
    points: CurvePoint[]
  ): string {

    return points
      .map(
        (point, index) =>
          `${index === 0 ? "M" : "L"} ` +
          `${xPosition(point.x)} ` +
          `${yPosition(point.y)}`
      )
      .join(" ");
  }

  function toggleCurve(id: string) {

    setHiddenCurves((previous) =>

      previous.includes(id)
        ? previous.filter(
            (item) => item !== id
          )
        : [...previous, id]
    );
  }

  const ticks = Array.from(
    { length: 6 },
    (_, index) => index / 5
  );

  const showBestMarker =
    showMaximum &&
    activeType === "f1_confidence" &&
    bestPoint !== null &&
    visibleCurves.some(
      (curve) =>
        curve.id === referenceCurve?.id
    );

  return (
    <section className="pfc-panel">

      <div className="pfc-header">

        <div>
          <h2>Performance Curves</h2>

          <p>
            {report.model.model_name}
            {" · "}
            Threshold-dependent evaluation
          </p>
        </div>

        <span className="pfc-source">
          {report.data_source === "demo"
            ? "Demo Data"
            : "Reported Results"}
        </span>

      </div>

      <div className="pfc-summary-grid">

        <div className="pfc-summary-card">

          <span>Maximum Recorded F1</span>

          <strong>
            {formatPercentage(
              bestPoint?.y ?? null
            )}
          </strong>

          <small>
            {referenceCurve?.name ??
              "Unambiguous F1 curve unavailable"}
          </small>

        </div>

        <div className="pfc-summary-card">

          <span>
            Confidence at Maximum F1
          </span>

          <strong>
            {bestPoint
              ? bestPoint.x.toFixed(3)
              : "—"}
          </strong>

          <small>
            Highest recorded F1 point
          </small>

        </div>

        <div className="pfc-summary-card">

          <span>Available Curve Types</span>

          <strong>
            {availableTypes.length} / 4
          </strong>

          <small>
            Based on imported report
          </small>

        </div>

      </div>

      <div className="pfc-tabs">

        {availableTypes.map((definition) => (

          <button
            type="button"
            key={definition.id}
            className={
              activeType === definition.id
                ? "pfc-tab active"
                : "pfc-tab"
            }
            onClick={() => {
              setMode(definition.id);
              setHiddenCurves([]);
            }}
          >
            {definition.label}
          </button>

        ))}

      </div>

      <div className="pfc-controls">

        <label>

          Curve Selection

          <select
            value={activeClass}
            onChange={(event) => {
              setSelectedClass(
                event.target.value
              );
              setHiddenCurves([]);
            }}
          >

            <option value="__all__">
              All Available Curves
            </option>

            {hasAggregate && (
              <option value="__aggregate__">
                Reported Aggregate
              </option>
            )}

            {classOptions.map((name) => (

              <option
                key={name}
                value={name}
              >
                {name}
              </option>

            ))}

          </select>

        </label>

        <button
          type="button"
          onClick={() => {
            setHiddenCurves([]);
            setInspectX(0.5);
            setShowMaximum(true);
            setSelectedClass("__all__");
          }}
        >
          Reset Display
        </button>

      </div>

      <div className="pfc-chart-scroll">

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="pfc-chart"
          role="img"
          aria-label={
            activeDefinition.label +
            " performance curve"
          }
        >

          {ticks.map((value) => (

            <g key={value}>

              <line
                x1={left}
                x2={width - right}
                y1={yPosition(value)}
                y2={yPosition(value)}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
              />

              <line
                x1={xPosition(value)}
                x2={xPosition(value)}
                y1={top}
                y2={height - bottom}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
              />

              <text
                x={left - 12}
                y={yPosition(value) + 4}
                textAnchor="end"
                className="pfc-axis-label"
              >
                {value.toFixed(1)}
              </text>

              <text
                x={xPosition(value)}
                y={height - bottom + 22}
                textAnchor="middle"
                className="pfc-axis-label"
              >
                {value.toFixed(1)}
              </text>

            </g>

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

          <line
            x1={xPosition(inspectX)}
            x2={xPosition(inspectX)}
            y1={top}
            y2={height - bottom}
            stroke="#64748b"
            strokeDasharray="3 5"
          />

          {visibleCurves.map((curve) => {

            const point = nearestPoint(
              curve.points,
              inspectX
            );

            return (
              <g key={curve.id}>

                <path
                  d={buildPath(curve.points)}
                  fill="none"
                  stroke={curve.color}
                  strokeWidth={
                    curve.className === null
                      ? 3.5
                      : 2
                  }
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {point && (

                  <circle
                    cx={xPosition(point.x)}
                    cy={yPosition(point.y)}
                    r={4.5}
                    fill={curve.color}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  >

                    <title>
                      {curve.name}
                      {": "}
                      x={point.x.toFixed(3)}
                      {", "}
                      y={point.y.toFixed(3)}
                    </title>

                  </circle>

                )}

              </g>
            );
          })}

          {showBestMarker && bestPoint && (

            <g>

              <line
                x1={xPosition(bestPoint.x)}
                x2={xPosition(bestPoint.x)}
                y1={top}
                y2={height - bottom}
                stroke="#d97706"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />

              <circle
                cx={xPosition(bestPoint.x)}
                cy={yPosition(bestPoint.y)}
                r={6}
                fill="#d97706"
                stroke="#ffffff"
                strokeWidth={2}
              />

              <text
                x={Math.min(
                  width - right - 55,
                  Math.max(
                    left + 55,
                    xPosition(bestPoint.x)
                  )
                )}
                y={top - 12}
                textAnchor="middle"
                fill="#b45309"
                fontSize={12}
              >
                Max F1:{" "}
                {(bestPoint.y * 100).toFixed(2)}%
              </text>

            </g>

          )}

          <text
            x={left + plotWidth / 2}
            y={height - 10}
            textAnchor="middle"
            className="pfc-axis-title"
          >
            {activeDefinition.xLabel}
          </text>

          <text
            transform={
              `translate(18, ${
                top + plotHeight / 2
              }) rotate(-90)`
            }
            textAnchor="middle"
            className="pfc-axis-title"
          >
            {activeDefinition.yLabel}
          </text>

        </svg>

      </div>

      {visibleCurves.length === 0 && (

        <div className="pfc-information">
          All selected curves are hidden.
          Enable a curve below.
        </div>

      )}

      <div className="pfc-legend">

        {filteredCurves.map((curve) => (

          <label key={curve.id}>

            <input
              type="checkbox"
              checked={
                !hiddenCurves.includes(
                  curve.id
                )
              }
              onChange={() =>
                toggleCurve(curve.id)
              }
            />

            <span
              className="pfc-legend-color"
              style={{
                backgroundColor: curve.color,
              }}
            />

            {curve.name}

          </label>

        ))}

      </div>

      {activeType === "f1_confidence" && (

        <label className="pfc-maximum-control">

          <input
            type="checkbox"
            checked={showMaximum}
            disabled={!bestPoint}
            onChange={(event) =>
              setShowMaximum(
                event.target.checked
              )
            }
          />

          Highlight Maximum Recorded F1

        </label>

      )}

      <div className="pfc-inspector">

        <div className="pfc-inspector-header">

          <label htmlFor="pfc-inspect-slider">

            Inspect{" "}
            {activeDefinition.xLabel}

          </label>

          <strong>
            {inspectX.toFixed(2)}
          </strong>

        </div>

        <input
          id="pfc-inspect-slider"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={inspectX}
          onChange={(event) =>
            setInspectX(
              Number(event.target.value)
            )
          }
        />

        <div className="pfc-table-scroll">

          <table className="pfc-table">

            <thead>

              <tr>
                <th>Curve</th>
                <th>
                  Recorded{" "}
                  {activeDefinition.xLabel}
                </th>
                <th>
                  {activeDefinition.yLabel}
                </th>
              </tr>

            </thead>

            <tbody>

              {visibleCurves.map((curve) => {

                const point = nearestPoint(
                  curve.points,
                  inspectX
                );

                return (
                  <tr key={curve.id}>

                    <td>

                      <span
                        className="pfc-table-color"
                        style={{
                          backgroundColor:
                            curve.color,
                        }}
                      />

                      {curve.name}

                    </td>

                    <td>
                      {point
                        ? point.x.toFixed(3)
                        : "—"}
                    </td>

                    <td>
                      {formatPercentage(
                        point?.y ?? null
                      )}
                    </td>

                  </tr>
                );
              })}

            </tbody>

          </table>

        </div>

        <p>
          Values represent the nearest recorded
          curve point, not interpolated predictions.
        </p>

      </div>

      <div className="pfc-analysis">

        <h3>Threshold Selection Guidance</h3>

        <p>
          Maximum F1 identifies the recorded
          operating point with the highest
          harmonic mean of precision and recall.
          It is not necessarily the best threshold
          for every application.
        </p>

        <p>
          Select thresholds using validation data
          and the intended error trade-off.
          Evaluate the selected threshold on an
          independent test set.
        </p>

        {report.protocol.dataset_split !==
          "validation" && (

          <div className="pfc-information">

            Current report split:{" "}
            <strong>
              {report.protocol.dataset_split}
            </strong>
            . Avoid using test results to tune
            the deployment threshold.

          </div>

        )}

      </div>

      <p className="pfc-note">

        Curves are displayed from imported
        numerical data. Aggregate curves are
        not reconstructed from individual
        class curves. No AP or mAP value is
        inferred from incomplete curve data.

      </p>

    </section>
  );
}
