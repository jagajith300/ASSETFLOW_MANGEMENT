export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  UNPROCESSABLE_ENTITY = 'UNPROCESSABLE_ENTITY',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  
  // Custom Business Error Codes
  ASSET_ALREADY_ALLOCATED = 'ASSET_ALREADY_ALLOCATED',
  BOOKING_OVERLAP = 'BOOKING_OVERLAP',
  INVALID_LIFECYCLE_TRANSITION = 'INVALID_LIFECYCLE_TRANSITION',
  AUDIT_CYCLE_CLOSED = 'AUDIT_CYCLE_CLOSED',
  DEPARTMENT_HAS_EMPLOYEES = 'DEPARTMENT_HAS_EMPLOYEES',
  DUPLICATE_RESOURCE = 'DUPLICATE_RESOURCE'
}

export class AppError extends Error {
  public statusCode: number;
  public code: ErrorCode;
  public fields?: Record<string, string>;

  constructor(statusCode: number, code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.fields = fields;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = 'Bad Request', fields?: Record<string, string>) {
    super(400, ErrorCode.VALIDATION_ERROR, message, fields);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(401, ErrorCode.UNAUTHORIZED, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(403, ErrorCode.FORBIDDEN, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource Not Found') {
    super(404, ErrorCode.NOT_FOUND, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code: ErrorCode = ErrorCode.CONFLICT) {
    super(409, code, message);
  }
}

export class UnprocessableEntityError extends AppError {
  constructor(message: string, fields?: Record<string, string>) {
    super(422, ErrorCode.UNPROCESSABLE_ENTITY, message, fields);
  }
}
