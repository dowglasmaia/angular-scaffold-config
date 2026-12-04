import { HttpErrorResponse } from '@angular/common/http';

export interface ApiError {
  readonly status: number;
  readonly message: string;
  /** Raw response body, kept so a feature can read field errors or problem details. */
  readonly body: unknown;
}

export function toApiError(response: HttpErrorResponse): ApiError {
  return { status: response.status, message: response.message, body: response.error };
}
