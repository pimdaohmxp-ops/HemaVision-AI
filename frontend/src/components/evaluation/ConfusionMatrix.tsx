
import { useState } from "react";

import type {
  ConfusionMatrixData,
} from "../../types/evaluation";

import "./ConfusionMatrix.css";

interface Props {
  data: ConfusionMatrixData | null;
}

type DisplayMode = "counts" | "normalized";

interface SelectedCell {
  row: number;
  col: number;
}

function validateMatrix(
  data: ConfusionMatrixData
): boolean {

  const n = data.labels.length;

  return (
    n > 0 &&
    new Set(data.labels).size === n &&
    data.matrix.length === n &&
    data.matrix.every(
      (row) =>
        row.length === n &&
        row.every(
          (value) =>
            Number.isFinite(value) &&
            value >= 0 &&
            (
              data.normalized
                ? value <= 1
                : Number.isInteger(value)
            )
        )
    )
  );
}

function transposeMatrix(
  matrix: number[][]
): number[][] {

  return matrix.map(
    (_, row) =>
      matrix.map(
        (column) => column[row]
      )
  );
}

export default function ConfusionMatrix({
  data,
}: Props) {

  const [mode, setMode] =
    useState<DisplayMode>("counts");

  const [selected, setSelected] =
    useState<SelectedCell | null>(null);

  if (!data) {
    return (
      <section className="cm-panel">

        <div className="cm-header">
          <div>
            <h2>Confusion Matrix</h2>
            <p>Class-level prediction analysis</p>
          </div>
        </div>

        <div className="cm-empty">
          <span className="cm-empty-icon">▦</span>
          <h3>No confusion matrix available</h3>
          <p>
            Import evaluation results to display
            the confusion matrix.
          </p>
        </div>

      </section>
    );
  }

  if (!validateMatrix(data)) {
    return (
      <section className="cm-panel">
        <h2>Confusion Matrix</h2>
        <div className="cm-warning">
          Invalid confusion matrix data.
          Please verify the evaluation report.
        </div>
      </section>
    );
  }

  const labels = data.labels;
  const n = labels.length;

  const actualMatrix =
    data.orientation === "predicted_rows"
      ? transposeMatrix(data.matrix)
      : data.matrix;

  const activeMode: DisplayMode =
    data.normalized
      ? "normalized"
      : mode;

  const rowTotals = actualMatrix.map(
    (row) =>
      row.reduce(
        (sum, value) => sum + value,
        0
      )
  );

  const displayMatrix =
    activeMode === "normalized" &&
    !data.normalized
      ? actualMatrix.map(
          (row, rowIndex) =>
            row.map(
              (value) =>
                rowTotals[rowIndex] > 0
                  ? value / rowTotals[rowIndex]
                  : 0
            )
        )
      : actualMatrix;

  const maxValue =
    activeMode === "normalized"
      ? 1
      : Math.max(
          1,
          ...displayMatrix.map(
            (row) => Math.max(...row)
          )
        );

  const totalSamples = data.normalized
    ? null
    : rowTotals.reduce(
        (sum, value) => sum + value,
        0
      );

  const diagonalSum = data.normalized
    ? null
    : actualMatrix.reduce(
        (sum, row, index) =>
          sum + row[index],
        0
      );

  const activeCell =
    selected &&
    selected.row < n &&
    selected.col < n
      ? selected
      : null;

  function formatValue(value: number) {

    if (activeMode === "normalized") {
      return `${(value * 100).toFixed(1)}%`;
    }

    return value.toLocaleString();
  }

  function getCellColor(value: number) {

    const intensity = Math.min(
      1,
      Math.max(0, value / maxValue)
    );

    return `rgba(21, 94, 104, ${
      0.04 + intensity * 0.96
    })`;
  }

  function getTextColor(value: number) {

    return value / maxValue > 0.55
      ? "#ffffff"
      : "#243746";
  }

  return (
    <section className="cm-panel">

      <div className="cm-header">

        <div>
          <h2>Confusion Matrix</h2>
          <p>
            {n} classes · Class-level prediction analysis
          </p>
        </div>

        <div className="cm-mode-controls">

          <button
            type="button"
            className={
              activeMode === "counts"
                ? "cm-mode active"
                : "cm-mode"
            }
            disabled={data.normalized}
            onClick={() => setMode("counts")}
          >
            Counts
          </button>

          <button
            type="button"
            className={
              activeMode === "normalized"
                ? "cm-mode active"
                : "cm-mode"
            }
            onClick={() => setMode("normalized")}
          >
            Normalized
          </button>

        </div>

      </div>

      <div className="cm-summary">

        <div className="cm-summary-item">
          <span>Matrix Classes</span>
          <strong>{n}</strong>
        </div>

        <div className="cm-summary-item">
          <span>Total Matrix Entries</span>
          <strong>
            {totalSamples === null
              ? "—"
              : totalSamples.toLocaleString()}
          </strong>
        </div>

        <div className="cm-summary-item">
          <span>Diagonal Entries</span>
          <strong>
            {diagonalSum === null
              ? "—"
              : diagonalSum.toLocaleString()}
          </strong>
        </div>

      </div>

      <div className="cm-axis-title">
        Predicted Class
      </div>

      <div className="cm-scroll">

        <table className="cm-table">

          <thead>
            <tr>

              <th className="cm-corner">
                Actual ↓ / Predicted →
              </th>

              {labels.map((label, index) => (
                <th
                  key={`column-${index}`}
                  className="cm-column-label"
                  scope="col"
                >
                  <span>{label}</span>
                </th>
              ))}

            </tr>
          </thead>

          <tbody>

            {displayMatrix.map((row, rowIndex) => (

              <tr key={`row-${rowIndex}`}>

                <th
                  scope="row"
                  className="cm-row-label"
                >
                  {labels[rowIndex]}
                </th>

                {row.map((value, colIndex) => {

                  const isSelected =
                    activeCell?.row === rowIndex &&
                    activeCell?.col === colIndex;

                  const cellClass = [
                    "cm-cell",
                    rowIndex === colIndex
                      ? "cm-diagonal"
                      : "",
                    isSelected
                      ? "cm-selected"
                      : "",
                  ].join(" ");

                  return (
                    <td
                      key={`${rowIndex}-${colIndex}`}
                      className="cm-cell-wrapper"
                    >

                      <button
                        type="button"
                        className={cellClass}
                        style={{
                          backgroundColor:
                            getCellColor(value),
                          color:
                            getTextColor(value),
                        }}
                        title={
                          `Actual: ${labels[rowIndex]}\n` +
                          `Predicted: ${labels[colIndex]}\n` +
                          `Value: ${formatValue(value)}`
                        }
                        aria-label={
                          `${labels[rowIndex]} predicted as ` +
                          `${labels[colIndex]}: ` +
                          formatValue(value)
                        }
                        aria-pressed={isSelected}
                        onClick={() =>
                          setSelected({
                            row: rowIndex,
                            col: colIndex,
                          })
                        }
                      >
                        {formatValue(value)}
                      </button>

                    </td>
                  );
                })}

              </tr>
            ))}

          </tbody>

        </table>

      </div>

      <div className="cm-legend">

        <span>0</span>

        <div className="cm-legend-gradient" />

        <span>
          {activeMode === "normalized"
            ? "100%"
            : maxValue.toLocaleString()}
        </span>

      </div>

      {activeCell && (

        <div className="cm-detail">

          <div className="cm-detail-header">

            <h3>Selected Cell</h3>

            <button
              type="button"
              onClick={() => setSelected(null)}
            >
              Clear
            </button>

          </div>

          <div className="cm-detail-grid">

            <div>
              <span>Actual Class</span>
              <strong>
                {labels[activeCell.row]}
              </strong>
            </div>

            <div>
              <span>Predicted Class</span>
              <strong>
                {labels[activeCell.col]}
              </strong>
            </div>

            <div>
              <span>Matrix Value</span>
              <strong>
                {formatValue(
                  displayMatrix
                    [activeCell.row]
                    [activeCell.col]
                )}
              </strong>
            </div>

            <div>
              <span>Matrix Position</span>
              <strong>
                {activeCell.row === activeCell.col
                  ? "Diagonal"
                  : "Off-diagonal"}
              </strong>
            </div>

            {!data.normalized && (
              <>
                <div>
                  <span>Count</span>
                  <strong>
                    {actualMatrix
                      [activeCell.row]
                      [activeCell.col]
                      .toLocaleString()}
                  </strong>
                </div>

                <div>
                  <span>Share of Actual Row</span>
                  <strong>
                    {rowTotals[activeCell.row] > 0
                      ? (
                          100 *
                          actualMatrix
                            [activeCell.row]
                            [activeCell.col] /
                          rowTotals[activeCell.row]
                        ).toFixed(2) + "%"
                      : "—"}
                  </strong>
                </div>
              </>
            )}

          </div>

        </div>
      )}

      {data.normalized && (
        <div className="cm-information">
          The source matrix is already normalized.
          Original counts are unavailable.
          Normalization follows the source report.
        </div>
      )}

      {!data.normalized &&
        activeMode === "normalized" && (
          <div className="cm-information">
            Each actual-class row is normalized
            independently. Rows with zero entries
            are displayed as zero.
          </div>
      )}

      <p className="cm-note">
        Matrix interpretation depends on the evaluation
        protocol. Object detection matrices may include
        background entries and unmatched objects.
        Diagonal entries alone do not establish
        overall model accuracy.
      </p>

    </section>
  );
}
