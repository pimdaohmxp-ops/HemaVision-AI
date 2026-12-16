import type { AnalysisResponse, ImagePreview, ImageMetadata } from "../types/results";
export type { AnalysisResponse } from "../types/results";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  'http://127.0.0.1:8000'

export type HealthResponse = {
  status: string
  backend: string
}

export type ModelStatus = {
  name: string
  description: string
  ready: boolean
  files_found: string[]
  file_count: number
  loaded_model?: string | null
}

export type ModelsResponse = {
  models: ModelStatus[]
}

export type ImageInfo = {
  filename: string
  format: string
  width: number
  height: number
  mode: string
  size_bytes: number
  size_mb: number
}

async function request<T>(
  endpoint: string
): Promise<T> {
  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      signal: AbortSignal.timeout(5000),
    }
  )

  if (!response.ok) {
    throw new Error(
      `HTTP Error: ${response.status}`
    )
  }

  return response.json() as Promise<T>
}

export function getHealth() {
  return request<HealthResponse>(
    '/api/health'
  )
}

export function getModels() {
  return request<ModelsResponse>(
    '/api/models'
  )
}

export async function getImagePreview(
  file: File,
  signal?: AbortSignal
): Promise<{
  status: string;
  image: ImageMetadata;
  preview: ImagePreview;
}> {

  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(
    `${API_BASE_URL}/api/preview`,
    {
      method: 'POST',
      body: formData,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(60000)])
        : AbortSignal.timeout(60000)
    }
  )

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      typeof error?.detail === 'string'
        ? error.detail
        : `Preview failed: HTTP ${response.status}`
    )
  }

  return response.json()
}


export async function analyzeImage(
  file: File,
  module: string,
  confidence: number,
  iou: number
): Promise<AnalysisResponse> {

  const formData = new FormData()

  formData.append('file', file)
  formData.append('module', module)
  formData.append(
    'confidence',
    confidence.toString()
  )
  formData.append(
    'iou',
    iou.toString()
  )

  const response = await fetch(
    `${API_BASE_URL}/api/analyze`,
    {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(180000),
    }
  )

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => null)

    throw new Error(
      typeof error?.detail === 'string'
        ? error.detail
        : `HTTP Error: ${response.status}`
    )
  }

  return response.json() as Promise<AnalysisResponse>
}
