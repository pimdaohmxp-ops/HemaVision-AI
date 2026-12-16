
import type {
  EvaluationReport,
} from "../types/evaluation";

import type {
  AnalysisModule,
} from "../types/results";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000";

export interface EvaluationError {
  module: AnalysisModule;
  file: string;
  error: string;
}

export interface EvaluationResponse {
  reports: EvaluationReport[];
  total_reports: number;
  invalid_reports: number;
  errors: EvaluationError[];
}

export interface EvaluationModuleStatus {
  module: AnalysisModule;
  files_found: number;
  valid_reports: number;
  status:
    | "available"
    | "invalid_reports"
    | "awaiting_data";
}

export interface EvaluationStatusResponse {
  modules: EvaluationModuleStatus[];
  total_reports: number;
  invalid_reports: number;
}

async function evaluationRequest<T>(
  endpoint: string
): Promise<T> {

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    10000
  );

  try {
    const response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        method: "GET",
        signal: controller.signal,
        cache: "no-store",
      }
    );

    if (!response.ok) {
      throw new Error(
        `Evaluation API error: ${response.status}`
      );
    }

    return (await response.json()) as T;

  } finally {
    clearTimeout(timeout);
  }
}

export function getEvaluationReports(
  module?: AnalysisModule
): Promise<EvaluationResponse> {

  const query = module
    ? `?module=${encodeURIComponent(module)}`
    : "";

  return evaluationRequest<EvaluationResponse>(
    `/api/evaluation${query}`
  );
}

export function getEvaluationStatus():
  Promise<EvaluationStatusResponse> {

  return evaluationRequest<EvaluationStatusResponse>(
    "/api/evaluation/status"
  );
}

export interface EvaluationImportResponse {
  status: "success";
  message: string;
  report_id: string;
  module: AnalysisModule;
  filename: string;
  report: EvaluationReport;
}

export async function importEvaluationReport(
  file: File
): Promise<EvaluationImportResponse> {

  const formData = new FormData();

  formData.append("file", file);

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    30000
  );

  try {

    const response = await fetch(
      `${API_BASE_URL}/api/evaluation/import`,
      {
        method: "POST",
        body: formData,
        signal: controller.signal,
      }
    );

    const data = await response.json();

    if (!response.ok) {

      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : `Import failed: ${response.status}`
      );
    }

    return data as EvaluationImportResponse;

  } finally {

    clearTimeout(timeout);
  }
}
