
import { useMemo, useState } from "react";

import type {
  ClassPerformance,
  EvaluationReport,
} from "../../types/evaluation";

import "./PerClassPerformance.css";

interface Props {
  report: EvaluationReport | null;
}

type SortKey =
  | "class_name"
  | "precision"
  | "recall"
  | "f1_score"
  | "support"
  | "ap50"
  | "ap50_95"
  | "mask_ap50"
  | "mask_ap50_95";

interface Column {
  key: SortKey;
  label: string;
}

const BASE_COLUMNS: Column[] = [
  { key: "class_name", label: "Cell Class" },
  { key: "precision", label: "Precision" },
  { key: "recall", label: "Recall" },
  { key: "f1_score", label: "F1-score" },
  { key: "support", label: "Support" },
];

function validMetric(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

function validSupport(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function formatMetric(
  value: unknown
): string {

  return validMetric(value)
    ? `${(value * 100).toFixed(2)}%`
    : "—";
}

function getNumericValue(
  row: ClassPerformance,
  key: SortKey
): number | null {

  if (key === "class_name") {
    return null;
  }

  const value = row[key];

  if (key === "support") {
    return validSupport(value)
      ? value
      : null;
  }

  return validMetric(value)
    ? value
    : null;
}

export default function PerClassPerformance({
  report,
}: Props) {

  const [search, setSearch] = useState("");

  const [sortKey, setSortKey] =
    useState<SortKey>("class_name");

  const [ascending, setAscending] =
    useState(true);

  const [reviewThreshold, setReviewThreshold] =
    useState(0.8);

  const [showBelowOnly, setShowBelowOnly] =
    useState(false);

  const rows = useMemo(() => {

    return (
      report?.class_performance ?? []
    ).filter(
      (row) =>
        row &&
        typeof row.class_name === "string" &&
        row.class_name.trim().length > 0 &&
        Number.isInteger(row.class_id)
    );

  }, [report]);

  const columns = useMemo(() => {

    const result = [...BASE_COLUMNS];

    const optionalColumns: Column[] = [
      { key: "ap50", label: "AP@50" },
      { key: "ap50_95", label: "AP@50–95" },
      { key: "mask_ap50", label: "Mask AP@50" },
      {
        key: "mask_ap50_95",
        label: "Mask AP@50–95",
      },
    ];

    for (const column of optionalColumns) {

      if (
        rows.some(
          (row) =>
            getNumericValue(
              row,
              column.key
            ) !== null
        )
      ) {
        result.push(column);
      }
    }

    return result;

  }, [rows]);

  const activeSortKey =
    columns.some(
      (column) => column.key === sortKey
    )
      ? sortKey
      : "class_name";

  const filteredRows = useMemo(() => {

    const query = search.trim().toLowerCase();

    return rows
      .filter((row) => {

        const matchesSearch =
          row.class_name
            .toLowerCase()
            .includes(query);

        const matchesThreshold =
          !showBelowOnly ||
          (
            validMetric(row.f1_score) &&
            row.f1_score < reviewThreshold
          );

        return (
          matchesSearch &&
          matchesThreshold
        );
      })
      .sort((a, b) => {

        const direction =
          ascending ? 1 : -1;

        if (activeSortKey === "class_name") {

          return direction *
            a.class_name.localeCompare(
              b.class_name
            );
        }

        const aValue = getNumericValue(
          a,
          activeSortKey
        );

        const bValue = getNumericValue(
          b,
          activeSortKey
        );

        // Missing values always appear last.

        if (aValue === null) {
          return bValue === null ? 0 : 1;
        }

        if (bValue === null) {
          return -1;
        }

        return direction * (aValue - bValue);
      });

  }, [
    rows,
    search,
    activeSortKey,
    ascending,
    reviewThreshold,
    showBelowOnly,
  ]);

  const validF1Rows = rows.filter(
    (row) => validMetric(row.f1_score)
  );

  const meanF1 =
    validF1Rows.length > 0
      ? validF1Rows.reduce(
          (sum, row) =>
            sum + (row.f1_score ?? 0),
          0
        ) / validF1Rows.length
      : null;

  const bestClass =
    [...validF1Rows].sort(
      (a, b) =>
        (b.f1_score ?? 0) -
        (a.f1_score ?? 0)
    )[0] ?? null;

  const weakestClass =
    [...validF1Rows].sort(
      (a, b) =>
        (a.f1_score ?? 0) -
        (b.f1_score ?? 0)
    )[0] ?? null;

  const belowThresholdCount =
    validF1Rows.filter(
      (row) =>
        (row.f1_score ?? 0) <
        reviewThreshold
    ).length;

  const totalSupport =
    rows.length > 0 &&
    rows.every(
      (row) => validSupport(row.support)
    )
      ? rows.reduce(
          (sum, row) =>
            sum + (row.support ?? 0),
          0
        )
      : null;

  function handleSort(key: SortKey) {

    if (activeSortKey === key) {

      setAscending(
        (previous) => !previous
      );

    } else {

      setSortKey(key);

      setAscending(
        key === "class_name"
      );
    }
  }

  function resetFilters() {

    setSearch("");
    setSortKey("class_name");
    setAscending(true);
    setReviewThreshold(0.8);
    setShowBelowOnly(false);
  }

  function renderCell(
    row: ClassPerformance,
    key: SortKey
  ) {

    if (key === "class_name") {

      return (
        <div className="pcp-class-name">

          <strong>
            {row.class_name}
          </strong>

          <span>
            Class ID: {row.class_id}
          </span>

        </div>
      );
    }

    const value = getNumericValue(
      row,
      key
    );

    if (value === null) {
      return (
        <span className="pcp-missing">
          —
        </span>
      );
    }

    if (key === "support") {
      return value.toLocaleString();
    }

    if (key === "f1_score") {

      const below =
        value < reviewThreshold;

      return (
        <div className="pcp-f1-cell">

          <strong
            className={
              below
                ? "pcp-f1-low"
                : "pcp-f1-high"
            }
          >
            {formatMetric(value)}
          </strong>

          <div
            className="pcp-f1-track"
            aria-hidden="true"
          >
            <div
              className={
                below
                  ? "pcp-f1-fill low"
                  : "pcp-f1-fill"
              }
              style={{
                width: `${value * 100}%`,
              }}
            />
          </div>

        </div>
      );
    }

    return formatMetric(value);
  }

  if (!report || rows.length === 0) {

    return (
      <section className="pcp-panel">

        <div className="pcp-header">

          <div>
            <h2>Per-class Performance</h2>
            <p>
              Individual cell class evaluation
            </p>
          </div>

        </div>

        <div className="pcp-empty">

          <span className="pcp-empty-icon">
            ▤
          </span>

          <h3>
            No class performance data
          </h3>

          <p>
            Import an evaluation report
            containing per-class metrics.
          </p>

        </div>

      </section>
    );
  }

  return (
    <section className="pcp-panel">

      <div className="pcp-header">

        <div>

          <h2>Per-class Performance</h2>

          <p>
            {report.model.model_name}
            {" · "}
            {rows.length} reported classes
          </p>

        </div>

        <span className="pcp-source">
          {report.data_source === "demo"
            ? "Demo Data"
            : "Reported Results"}
        </span>

      </div>

      <div className="pcp-summary-grid">

        <div className="pcp-summary-card">

          <span>Mean Reported F1</span>

          <strong>
            {formatMetric(meanF1)}
          </strong>

          <small>
            {validF1Rows.length} of
            {" "}
            {rows.length} classes
          </small>

        </div>

        <div className="pcp-summary-card">

          <span>Highest F1-score</span>

          <strong>
            {formatMetric(
              bestClass?.f1_score
            )}
          </strong>

          <small>
            {bestClass?.class_name ?? "—"}
          </small>

        </div>

        <div className="pcp-summary-card">

          <span>Lowest F1-score</span>

          <strong className="pcp-f1-low">
            {formatMetric(
              weakestClass?.f1_score
            )}
          </strong>

          <small>
            {weakestClass?.class_name ?? "—"}
          </small>

        </div>

        <div className="pcp-summary-card">

          <span>Below Review Threshold</span>

          <strong>
            {validF1Rows.length > 0
              ? `${belowThresholdCount} / ${validF1Rows.length}`
              : "—"}
          </strong>

          <small>
            F1 below
            {" "}
            {(reviewThreshold * 100).toFixed(0)}%
          </small>

        </div>

      </div>

      <div className="pcp-controls">

        <input
          type="search"
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
          placeholder="Search cell class..."
          aria-label="Search cell class"
        />

        <select
          value={activeSortKey}
          aria-label="Sort class performance"
          onChange={(event) =>
            setSortKey(
              event.target.value as SortKey
            )
          }
        >
          {columns.map((column) => (
            <option
              key={column.key}
              value={column.key}
            >
              {column.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            setAscending(
              (previous) => !previous
            )
          }
        >
          {ascending
            ? "↑ Ascending"
            : "↓ Descending"}
        </button>

        <button
          type="button"
          onClick={resetFilters}
        >
          Reset
        </button>

      </div>

      <div className="pcp-threshold-panel">

        <div className="pcp-threshold-header">

          <label htmlFor="pcp-review-threshold">
            F1-score Review Threshold
          </label>

          <strong>
            {(reviewThreshold * 100).toFixed(0)}%
          </strong>

        </div>

        <input
          id="pcp-review-threshold"
          type="range"
          min={0}
          max={100}
          step={1}
          value={reviewThreshold * 100}
          onChange={(event) =>
            setReviewThreshold(
              Number(event.target.value) / 100
            )
          }
        />

        <label className="pcp-checkbox">

          <input
            type="checkbox"
            checked={showBelowOnly}
            onChange={(event) =>
              setShowBelowOnly(
                event.target.checked
              )
            }
          />

          Show only classes below threshold

        </label>

        <small>
          This threshold is for visual review only.
          It does not change model predictions
          or evaluation results.
        </small>

      </div>

      <div className="pcp-table-scroll">

        <table className="pcp-table">

          <thead>

            <tr>

              {columns.map((column) => (

                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    activeSortKey === column.key
                      ? ascending
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >

                  <button
                    type="button"
                    onClick={() =>
                      handleSort(column.key)
                    }
                  >
                    {column.label}

                    {activeSortKey === column.key
                      ? ascending
                        ? " ↑"
                        : " ↓"
                      : ""}
                  </button>

                </th>

              ))}

            </tr>

          </thead>

          <tbody>

            {filteredRows.map((row, index) => (

              <tr
                key={`${row.class_id}-${index}`}
              >

                {columns.map((column) => (

                  <td key={column.key}>

                    {renderCell(
                      row,
                      column.key
                    )}

                  </td>

                ))}

              </tr>

            ))}

            {filteredRows.length === 0 && (

              <tr>

                <td
                  colSpan={columns.length}
                  className="pcp-no-matches"
                >
                  No classes match the
                  current filters.
                </td>

              </tr>

            )}

          </tbody>

        </table>

      </div>

      <div className="pcp-footer">

        <span>
          Showing {filteredRows.length}
          {" of "}
          {rows.length} reported classes
        </span>

        <span>
          Total reported support:
          {" "}
          <strong>
            {totalSupport === null
              ? "—"
              : totalSupport.toLocaleString()}
          </strong>
        </span>

      </div>

      <p className="pcp-note">

        Mean reported F1 is calculated only from
        classes with valid F1 values. Missing
        metrics are excluded, not replaced
        with zero. Support represents the
        class-level evaluation sample or
        instance count defined by the report.

      </p>

    </section>
  );
}
