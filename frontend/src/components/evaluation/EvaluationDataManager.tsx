
import { useRef, useState } from "react";

import type {
  EvaluationReport,
} from "../../types/evaluation";

import {
  importEvaluationReport,
} from "../../services/evaluationApi";

import {
  exportEvaluationJSON,
  exportAllEvaluations,
  exportEvaluationCSV,
  downloadEvaluationTemplate,
} from "../../services/evaluationExport";

import "./EvaluationDataManager.css";

interface Props {
  reports: EvaluationReport[];
  selectedReport: EvaluationReport | null;
  onImported: () => void | Promise<void>;
}

export default function EvaluationDataManager({
  reports,
  selectedReport,
  onImported,
}: Props) {

  const inputRef =
    useRef<HTMLInputElement>(null);

  const [file, setFile] =
    useState<File | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  const realReports = reports.filter(
    (report) =>
      report.data_source === "real"
  );

  function selectFile(
    selectedFile: File | null
  ) {

    setMessage("");
    setError("");
    setFile(null);

    if (!selectedFile) return;

    if (
      !selectedFile.name
        .toLowerCase()
        .endsWith(".json")
    ) {

      setError(
        "Please select a JSON file."
      );

      return;
    }

    if (
      selectedFile.size === 0 ||
      selectedFile.size > 10 * 1024 * 1024
    ) {

      setError(
        "File must be between 1 byte and 10 MB."
      );

      return;
    }

    setFile(selectedFile);
  }

  async function handleImport() {

    if (!file || loading) return;

    setLoading(true);
    setMessage("");
    setError("");

    try {

      const result =
        await importEvaluationReport(file);

      setMessage(
        `Imported: ${result.report_id}`
      );

      setFile(null);

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      try {

        await onImported();

      } catch {

        setError(
          "Report saved, but dashboard refresh failed. " +
          "Please refresh the page."
        );
      }

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to import report."
      );

    } finally {

      setLoading(false);
    }
  }

  return (
    <section className="edm-panel">

      <div className="edm-header">

        <h2>Evaluation Data Management</h2>

        <p>
          Import and export model evaluation reports.
        </p>

      </div>

      <div className="edm-summary">

        <div>

          <span>Imported Reports</span>

          <strong>
            {realReports.length}
          </strong>

        </div>

        <div>

          <span>Supported Modules</span>

          <strong>4</strong>

        </div>

        <div>

          <span>Schema Version</span>

          <strong>1.0</strong>

        </div>

      </div>

      <div className="edm-section">

        <h3>Import Evaluation Report</h3>

        <div
          className="edm-upload"
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {

            event.preventDefault();

            if (!loading) {

              selectFile(
                event.dataTransfer.files[0] ??
                null
              );
            }
          }}
        >

          <span className="edm-upload-icon">
            ↑
          </span>

          <h3>Upload JSON Report</h3>

          <p>
            Drag and drop a file or browse.
          </p>

          <small>
            JSON only · Maximum 10 MB
          </small>

          <input
            ref={inputRef}
            type="file"
            accept=".json,application/json"
            hidden
            disabled={loading}
            onChange={(event) => {

              selectFile(
                event.target.files?.[0] ??
                null
              );

              event.target.value = "";
            }}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() =>
              inputRef.current?.click()
            }
          >
            Browse JSON File
          </button>

        </div>

        {file && (

          <div className="edm-selected">

            <div>

              <strong>{file.name}</strong>

              <small>
                {(file.size / 1024).toFixed(2)}
                {" KB"}
              </small>

            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => setFile(null)}
            >
              Remove
            </button>

          </div>

        )}

        <button
          type="button"
          className="edm-primary"
          disabled={!file || loading}
          onClick={handleImport}
        >

          {loading
            ? "Importing..."
            : "Validate & Import Report"}

        </button>

        {message && (
          <div
            className="edm-success"
            role="status"
          >
            {message}
          </div>
        )}

        {error && (
          <div
            className="edm-error"
            role="alert"
          >
            {error}
          </div>
        )}

      </div>

      <div className="edm-section">

        <h3>Export Evaluation Data</h3>

        <div className="edm-export-row">

          <div>

            <strong>Selected Report JSON</strong>

            <p>
              Download the complete selected report.
            </p>

          </div>

          <button
            type="button"
            disabled={!selectedReport}
            onClick={() => {

              if (selectedReport) {

                exportEvaluationJSON(
                  selectedReport
                );
              }
            }}
          >
            Download
          </button>

        </div>

        <div className="edm-export-row">

          <div>

            <strong>Evaluation Metrics CSV</strong>

            <p>
              Export reported metrics for Excel.
            </p>

          </div>

          <button
            type="button"
            disabled={realReports.length === 0}
            onClick={() =>
              exportEvaluationCSV(realReports)
            }
          >
            Download
          </button>

        </div>

        <div className="edm-export-row">

          <div>

            <strong>All Evaluation Reports</strong>

            <p>
              Download all reported results
              as a combined JSON archive.
            </p>

          </div>

          <button
            type="button"
            disabled={realReports.length === 0}
            onClick={() =>
              exportAllEvaluations(realReports)
            }
          >
            Download
          </button>

        </div>

        <div className="edm-export-row">

          <div>

            <strong>Evaluation JSON Template</strong>

            <p>
              Standard report format for team members.
            </p>

          </div>

          <button
            type="button"
            onClick={downloadEvaluationTemplate}
          >
            Download
          </button>

        </div>

      </div>

      <p className="edm-note">

        Imported reports are stored by the backend.
        Duplicate report IDs are rejected.
        Demo reports are excluded from bulk exports.
        Imported metrics are reported values,
        not independently verified measurements.

      </p>

    </section>
  );
}
