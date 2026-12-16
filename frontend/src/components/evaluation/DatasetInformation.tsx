
import { useState } from "react";

import type {
  EvaluationReport,
} from "../../types/evaluation";

import "./DatasetInformation.css";

interface Props {
  report: EvaluationReport | null;
}

type SortMode =
  | "descending"
  | "ascending"
  | "name";

type DisplayMode =
  | "count"
  | "percentage";

interface ClassRow {
  name: string;
  count: number | null;
}

const SPLIT_COLORS = [
  "#155e68",
  "#4295a0",
  "#a8cdd2",
];

function validCount(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function formatCount(
  value: unknown
): string {

  return validCount(value)
    ? value.toLocaleString()
    : "—";
}

export default function DatasetInformation({
  report,
}: Props) {

  const [sortMode, setSortMode] =
    useState<SortMode>("descending");

  const [displayMode, setDisplayMode] =
    useState<DisplayMode>("count");

  if (!report) {

    return (
      <section className="di-panel">

        <div className="di-header">
          <div>
            <h2>Dataset Information</h2>
            <p>Dataset composition and balance</p>
          </div>
        </div>

        <div className="di-empty">

          <span>▤</span>

          <h3>No dataset information available</h3>

          <p>
            Import an evaluation report to
            display dataset statistics.
          </p>

        </div>

      </section>
    );
  }

  const dataset = report.dataset;

  const totalImages =
    validCount(dataset.total_images)
      ? dataset.total_images
      : null;

  const splits = [
    {
      name: "Training",
      count: dataset.train_images,
      color: SPLIT_COLORS[0],
    },
    {
      name: "Validation",
      count: dataset.validation_images,
      color: SPLIT_COLORS[1],
    },
    {
      name: "Testing",
      count: dataset.test_images,
      color: SPLIT_COLORS[2],
    },
  ];

  const completeSplits =
    splits.every(
      (split) => validCount(split.count)
    );

  const splitTotal = completeSplits
    ? splits.reduce(
        (sum, split) =>
          sum + (split.count ?? 0),
        0
      )
    : null;

  const consistentSplits =
    completeSplits &&
    totalImages !== null &&
    splitTotal === totalImages;

  const canDisplaySplitChart =
    consistentSplits &&
    totalImages !== null &&
    totalImages > 0;

  const classNames = [
    ...new Set(
      dataset.class_names.filter(
        (name) =>
          typeof name === "string" &&
          name.trim().length > 0
      )
    ),
  ];

  const distribution =
    dataset.class_distribution;

  const distributionNames =
    distribution
      ? Object.keys(distribution)
      : [];

  const unknownClasses =
    distributionNames.filter(
      (name) => !classNames.includes(name)
    );

  const allClassNames = [
    ...new Set([
      ...classNames,
      ...distributionNames,
    ]),
  ];

  const classRows: ClassRow[] =
    allClassNames.map((name) => {

      const value =
        distribution?.[name];

      return {
        name,
        count: validCount(value)
          ? value
          : null,
      };
    });

  const knownRows = classRows.filter(
    (
      row
    ): row is {
      name: string;
      count: number;
    } => row.count !== null
  );

  const completeDistribution =
    classRows.length > 0 &&
    classNames.length > 0 &&
    knownRows.length === classRows.length &&
    unknownClasses.length === 0 &&
    dataset.distribution_unit !== null;

  const distributionTotal =
    knownRows.reduce(
      (sum, row) => sum + row.count,
      0
    );

  const maxCount =
    knownRows.length > 0
      ? Math.max(
          ...knownRows.map(
            (row) => row.count
          )
        )
      : 0;

  const minCount =
    knownRows.length > 0
      ? Math.min(
          ...knownRows.map(
            (row) => row.count
          )
        )
      : null;

  const mostRepresented =
    completeDistribution &&
    maxCount > 0
      ? knownRows.filter(
          (row) => row.count === maxCount
        )
      : [];

  const leastRepresented =
    completeDistribution &&
    minCount !== null
      ? knownRows.filter(
          (row) => row.count === minCount
        )
      : [];

  const zeroCountClasses =
    knownRows.filter(
      (row) => row.count === 0
    );

  const imbalanceRatio =
    completeDistribution &&
    minCount !== null &&
    minCount > 0
      ? maxCount / minCount
      : null;

  const averageCount =
    completeDistribution
      ? distributionTotal /
        classRows.length
      : null;

  const canShowPercentage =
    completeDistribution &&
    distributionTotal > 0;

  const activeDisplayMode =
    displayMode === "percentage" &&
    canShowPercentage
      ? "percentage"
      : "count";

  const sortedRows =
    [...classRows].sort((a, b) => {

      if (sortMode === "name") {
        return a.name.localeCompare(b.name);
      }

      if (
        a.count === null &&
        b.count === null
      ) {
        return a.name.localeCompare(b.name);
      }

      if (a.count === null) return 1;
      if (b.count === null) return -1;

      return sortMode === "descending"
        ? b.count - a.count
        : a.count - b.count;
    });

  const unitLabel =
    dataset.distribution_unit === "instances"
      ? "Cell Instances"
      : dataset.distribution_unit === "images"
      ? "Images"
      : "Unknown Unit";

  function percentage(
    count: number | null
  ): string {

    if (
      count === null ||
      !canShowPercentage
    ) {
      return "—";
    }

    return (
      count /
      distributionTotal *
      100
    ).toFixed(2) + "%";
  }

  return (
    <section className="di-panel">

      <div className="di-header">

        <div>

          <h2>Dataset Information</h2>

          <p>
            {dataset.dataset_name}
            {" · "}
            {dataset.dataset_version}
          </p>

        </div>

        <span className="di-source">
          {report.data_source === "demo"
            ? "Demo Data"
            : "Reported Results"}
        </span>

      </div>

      <div className="di-summary-grid">

        <div className="di-summary-card">
          <span>Total Images</span>
          <strong>
            {formatCount(totalImages)}
          </strong>
        </div>

        <div className="di-summary-card">
          <span>Dataset Classes</span>
          <strong>{classNames.length}</strong>
        </div>

        <div className="di-summary-card">
          <span>Training Images</span>
          <strong>
            {formatCount(dataset.train_images)}
          </strong>
        </div>

        <div className="di-summary-card">
          <span>Validation Images</span>
          <strong>
            {formatCount(
              dataset.validation_images
            )}
          </strong>
        </div>

        <div className="di-summary-card">
          <span>Testing Images</span>
          <strong>
            {formatCount(dataset.test_images)}
          </strong>
        </div>

        <div className="di-summary-card">
          <span>Evaluation Split</span>
          <strong className="di-split-name">
            {report.protocol.dataset_split
              .replaceAll("_", " ")}
          </strong>
        </div>

      </div>

      <div className="di-section">

        <h3>Dataset Split</h3>

        <p>
          Reported training, validation
          and testing image allocation.
        </p>

        {canDisplaySplitChart &&
          totalImages !== null && (

            <div className="di-split-bar">

              {splits.map((split) => {

                const ratio =
                  (split.count ?? 0) /
                  totalImages * 100;

                if (ratio === 0) {
                  return null;
                }

                return (
                  <div
                    key={split.name}
                    style={{
                      width: `${ratio}%`,
                      backgroundColor:
                        split.color,
                    }}
                    title={
                      `${split.name}: ` +
                      `${ratio.toFixed(2)}%`
                    }
                  >

                    {ratio >= 10
                      ? `${ratio.toFixed(1)}%`
                      : ""}

                  </div>
                );
              })}

            </div>

          )}

        <div className="di-split-grid">

          {splits.map((split) => (

            <div
              className="di-split-card"
              key={split.name}
            >

              <div className="di-split-label">

                <span
                  className="di-color-dot"
                  style={{
                    backgroundColor:
                      split.color,
                  }}
                />

                {split.name}

              </div>

              <strong>
                {formatCount(split.count)}
              </strong>

              <small>

                {canDisplaySplitChart &&
                totalImages !== null
                  ? (
                      (split.count ?? 0) /
                      totalImages * 100
                    ).toFixed(2) + "%"
                  : "Percentage unavailable"}

              </small>

            </div>

          ))}

        </div>

        {!consistentSplits && (

          <div className="di-warning">

            {completeSplits &&
            totalImages !== null
              ? "Split counts do not match the reported total image count."
              : "Dataset split information is incomplete."}

            {" "}
            Split percentages are not
            calculated until the counts
            are complete and consistent.

          </div>

        )}

      </div>

      <div className="di-section">

        <h3>Class Distribution</h3>

        <p>
          Distribution unit: {unitLabel}
        </p>

        <div className="di-controls">

          <label>

            Sort Classes

            <select
              value={sortMode}
              onChange={(event) =>
                setSortMode(
                  event.target.value as SortMode
                )
              }
            >

              <option value="descending">
                Highest Count First
              </option>

              <option value="ascending">
                Lowest Count First
              </option>

              <option value="name">
                Class Name
              </option>

            </select>

          </label>

          <label>

            Display Unit

            <select
              value={activeDisplayMode}
              onChange={(event) =>
                setDisplayMode(
                  event.target.value as DisplayMode
                )
              }
            >

              <option value="count">
                Count
              </option>

              <option
                value="percentage"
                disabled={!canShowPercentage}
              >
                Percentage
              </option>

            </select>

          </label>

        </div>

        {sortedRows.length === 0 && (

          <div className="di-empty">

            <h3>No class distribution data</h3>

            <p>
              Import class names and
              corresponding sample counts.
            </p>

          </div>

        )}

        {sortedRows.map((row) => {

          const barWidth =
            row.count === null
              ? 0
              : activeDisplayMode ===
                "percentage"
              ? row.count /
                distributionTotal * 100
              : maxCount > 0
              ? row.count / maxCount * 100
              : 0;

          return (
            <div
              className="di-class-row"
              key={row.name}
            >

              <div className="di-class-label">

                <span>{row.name}</span>

                <strong>

                  {activeDisplayMode ===
                  "percentage"
                    ? percentage(row.count)
                    : formatCount(row.count)}

                </strong>

              </div>

              <div className="di-class-track">

                <div
                  className="di-class-fill"
                  style={{
                    width: `${barWidth}%`,
                  }}
                />

              </div>

              {row.count === null && (
                <small>
                  Count not provided
                </small>
              )}

            </div>
          );
        })}

        {sortedRows.length > 0 && (

          <div className="di-chart-scale">

            <span>0</span>

            <span>
              {activeDisplayMode ===
              "percentage"
                ? "100%"
                : formatCount(maxCount)}
            </span>

          </div>

        )}

        {!completeDistribution && (

          <div className="di-warning">

            Class distribution information
            is incomplete or inconsistent.
            Full distribution percentages
            and imbalance statistics are
            unavailable.

          </div>

        )}

        {unknownClasses.length > 0 && (

          <div className="di-warning">

            Unregistered class names:{" "}
            {unknownClasses.join(", ")}

          </div>

        )}

      </div>

      <div className="di-section">

        <h3>Class Balance Analysis</h3>

        <div className="di-balance-grid">

          <div className="di-summary-card">

            <span>
              Total Class Counts
            </span>

            <strong>
              {completeDistribution
                ? formatCount(distributionTotal)
                : "—"}
            </strong>

            <small>{unitLabel}</small>

          </div>

          <div className="di-summary-card">

            <span>Imbalance Ratio</span>

            <strong>

              {imbalanceRatio !== null
                ? `${imbalanceRatio.toFixed(2)} : 1`
                : completeDistribution &&
                  maxCount > 0 &&
                  minCount === 0
                ? "∞"
                : "—"}

            </strong>

            <small>Maximum / Minimum</small>

          </div>

          <div className="di-summary-card">

            <span>Average Count per Class</span>

            <strong>
              {averageCount !== null
                ? averageCount.toFixed(1)
                : "—"}
            </strong>

          </div>

          <div className="di-summary-card">

            <span>Classes with Zero Count</span>

            <strong>
              {completeDistribution
                ? zeroCountClasses.length
                : "—"}
            </strong>

          </div>

          <div className="di-summary-card">

            <span>Most Represented</span>

            <strong className="di-class-name">
              {mostRepresented.length > 0
                ? mostRepresented
                    .map((row) => row.name)
                    .join(", ")
                : "—"}
            </strong>

            <small>
              {mostRepresented.length > 0
                ? `${formatCount(maxCount)} each`
                : "Unavailable"}
            </small>

          </div>

          <div className="di-summary-card">

            <span>Least Represented</span>

            <strong className="di-class-name">
              {leastRepresented.length > 0
                ? leastRepresented
                    .map((row) => row.name)
                    .join(", ")
                : "—"}
            </strong>

            <small>
              {leastRepresented.length > 0
                ? `${formatCount(minCount)} each`
                : "Unavailable"}
            </small>

          </div>

        </div>

        {zeroCountClasses.length > 0 && (

          <div className="di-warning">

            Classes with reported zero samples:{" "}

            {zeroCountClasses
              .map((row) => row.name)
              .join(", ")}

            . Review dataset coverage before
            interpreting model performance.

          </div>

        )}

      </div>

      <div className="di-section">

        <h3>Detailed Class Statistics</h3>

        <div className="di-table-scroll">

          <table className="di-table">

            <thead>
              <tr>
                <th>Class Name</th>
                <th>{unitLabel}</th>
                <th>Distribution</th>
              </tr>
            </thead>

            <tbody>

              {sortedRows.map((row) => (

                <tr key={row.name}>

                  <td>{row.name}</td>

                  <td>
                    {formatCount(row.count)}
                  </td>

                  <td>
                    {percentage(row.count)}
                  </td>

                </tr>

              ))}

              {sortedRows.length === 0 && (
                <tr>
                  <td colSpan={3}>
                    No class data available.
                  </td>
                </tr>
              )}

            </tbody>

            <tfoot>

              <tr>

                <td>Total</td>

                <td>
                  {completeDistribution
                    ? formatCount(distributionTotal)
                    : "—"}
                </td>

                <td>
                  {canShowPercentage
                    ? "100%"
                    : "—"}
                </td>

              </tr>

            </tfoot>

          </table>

        </div>

      </div>

      <div className="di-methodology">

        <h3>Dataset Interpretation</h3>

        <p>
          Image counts and cell instance
          counts represent different quantities.
          A blood smear image may contain
          multiple annotated cells.
        </p>

        <p>
          Class imbalance may affect model
          learning and minority-class recall.
          Review per-class performance together
          with the dataset distribution.
        </p>

        <p>
          Matching dataset split counts do not
          establish that the splits are free
          from duplicate images, patient overlap
          or data leakage.
        </p>

      </div>

      <p className="di-note">

        Missing counts are displayed as
        unavailable, not zero. Dataset
        statistics are taken from the
        imported evaluation report and
        are not independently verified
        against image files.

      </p>

    </section>
  );
}
