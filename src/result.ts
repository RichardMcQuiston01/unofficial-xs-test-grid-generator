/** Machine-readable reason a request was rejected. */
export type ErrorCode =
  | 'invalid_machine'
  | 'invalid_laser'
  | 'laser_needs_machine'
  | 'invalid_material'
  | 'invalid_process_type'
  | 'invalid_shape'
  | 'shape_not_applicable'
  | 'invalid_output_mode'
  | 'invalid_image'
  | 'image_not_applicable'
  | 'invalid_label_settings'
  | 'invalid_fixed_settings'
  | 'invalid_axis_kind'
  | 'duplicate_axis'
  | 'axis_not_allowed'
  | 'invalid_axis_values'
  | 'invalid_grid_size'
  | 'invalid_spacing'
  | 'layout_overflow'
  | 'too_many_cells'
  | 'writer_failure';

export interface GridError {
  readonly code: ErrorCode;
  /** Says what was wrong and what is allowed; safe to show to a user. */
  readonly message: string;
  /** The config field the problem relates to, when there is one. */
  readonly field?: string;
}

/** Outcome of an operation the caller must check before using the value. */
export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly GridError[] };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T = never>(errors: readonly GridError[]): Result<T> {
  return { ok: false, errors };
}

export function gridError(
  code: ErrorCode,
  message: string,
  field?: string
): GridError {
  return field === undefined ? { code, message } : { code, message, field };
}

/** Joins error messages, for logs or a single error string. */
export function errorMessages(errors: readonly GridError[]): string {
  return errors.map((error) => error.message).join(' ');
}
