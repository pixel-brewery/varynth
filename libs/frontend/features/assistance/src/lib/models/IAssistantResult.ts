import type { IAssistanceResultResponse } from '../../api/models/IAssistanceResultResponse';
import type { IDesignDocument } from '../../api/models/IDesignDocument';

export interface IAssistantResult {
  projectId: string;
  baseRevision: number;
  contextText: string;
  sourceDocument: IDesignDocument;
  response: IAssistanceResultResponse;
}
