import { ProblemDetailResponse } from '@pixel-brewery/archipel-platform-core';

/** Shared error projections; individual routes retain their own success schema. */
export const PROJECT_API_FAILURES = [
  {
    status: 404,
    description: 'The requested project, revision or context does not exist.',
    type: ProblemDetailResponse,
  },
  {
    status: 409,
    description:
      'The expected revision is stale, or the project archive state does not allow this operation.',
    type: ProblemDetailResponse,
  },
  {
    status: 422,
    description: 'The request, document, import or file reference is invalid.',
    type: ProblemDetailResponse,
  },
];
