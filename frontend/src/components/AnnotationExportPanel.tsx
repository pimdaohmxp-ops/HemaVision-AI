import { useState, useEffect } from "react";
import type { AnnotationResult } from "../types/results";

import {
  getExportSummary,
  validateDatasetExport,
  exportLabelMe,
  exportYolo,
  exportDatasetZip
} from "../services/annotationExport";

import type {
  YoloExportMode
} from "../services/annotationExport";

import "./AnnotationExportPanel.css";

interface Props {
  result: AnnotationResult;
  originalImage: File;
}

export default function AnnotationExportPanel({
  result,
  originalImage
}: Props) {

  const [mode, setMode] =
    useState<YoloExportMode>("multi-class");

  const [confirmed, setConfirmed] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const summary = getExportSummary(result);

  useEffect(() => {
    setConfirmed(false);
    setError("");
  }, [result, originalImage]);

  const ready =
    summary.canExport &&
    summary.allReviewed &&
    confirmed;

  async function handleExport(
    format: "labelme" | "yolo" | "zip"
  ) {

    setError("");
    setBusy(true);

    try {

      if (format === "labelme") {
        exportLabelMe(
          result,
          originalImage.name
        );
      }

      if (format === "yolo") {

        validateDatasetExport(
          result,
          confirmed
        );

        exportYolo(
          result,
          originalImage.name,
          mode
        );
      }

      if (format === "zip") {

        await exportDatasetZip(
          result,
          originalImage,
          mode,
          confirmed
        );
      }

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Export failed."
      );

    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="annotation-export-panel">

      <header>
        <h3>Dataset Export</h3>
        <p>
          Export human-reviewed annotations
          for dataset preparation.
        </p>
      </header>

      <div className="export-review-grid">

        <div>
          <span>Approved</span>
          <strong className="export-approved">
            {summary.approved}
          </strong>
        </div>

        <div>
          <span>Pending</span>
          <strong className="export-pending">
            {summary.pending}
          </strong>
        </div>

        <div>
          <span>Rejected</span>
          <strong className="export-rejected">
            {summary.rejected}
          </strong>
        </div>

      </div>

      <div className="export-progress-label">
        <span>Review Progress</span>
        <strong>
          {summary.reviewProgress.toFixed(0)}%
        </strong>
      </div>

      <div className="export-progress-track">
        <div style={{
          width: `${summary.reviewProgress}%`
        }} />
      </div>

      <div className="export-mode">

        <label>YOLO Export Mode</label>

        <select
          value={mode}
          disabled={busy}
          onChange={event =>
            setMode(
              event.target.value as YoloExportMode
            )
          }
        >
          <option value="single-class">
            Single-Class Detection (Cell)
          </option>

          <option value="multi-class">
            Multi-Class Detection (12 Classes)
          </option>

        </select>

      </div>

      <label className="export-confirmation">

        <input
          type="checkbox"
          checked={confirmed}
          disabled={
            busy ||
            !summary.allReviewed ||
            !summary.canExport
          }
          onChange={event =>
            setConfirmed(event.target.checked)
          }
        />

        <span>
          I confirm that the entire image has
          been reviewed and all target cells
          are correctly annotated.
        </span>

      </label>

      <div className="export-actions">

        <button
          type="button"
          disabled={busy || !summary.canExport}
          onClick={() => handleExport("labelme")}
        >
          Download LabelMe JSON (Draft)
        </button>

        <button
          type="button"
          disabled={busy || !ready}
          onClick={() => handleExport("yolo")}
        >
          Download YOLO TXT
        </button>

        <button
          type="button"
          disabled={busy || !ready}
          onClick={() => handleExport("zip")}
        >
          {busy
            ? "Processing Export..."
            : "Download Dataset ZIP"}
        </button>

      </div>

      {error && (
        <div role="alert" className="export-error">
          {error}
        </div>
      )}

      <div className="export-note">
        Pending and rejected annotations are excluded.
        Check the entire image for missed cells before
        using exported labels for training.
        For research use only.
      </div>

    </section>
  );
}
