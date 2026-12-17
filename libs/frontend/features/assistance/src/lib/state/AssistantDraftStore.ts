import { Injectable, signal } from '@angular/core';
import { form, maxLength, required } from '@angular/forms/signals';
import type { IAssistanceConnectionResponse } from '../../api/models/IAssistanceConnectionResponse';
import type { IAssistantContext } from '../models/IAssistantContext';
import type { IAssistantResult } from '../models/IAssistantResult';
import { assistanceLoc } from '../loc/assistance.de';

/** Window-memory editor state survives navigation to connections and project review. It never saves a project. */
@Injectable()
export class AssistantDraftStore {
  private readonly _model = signal({
    projectId: '',
    connectionId: 'openai-api' as IAssistanceConnectionResponse['id'],
    model: '',
    prompt: '',
    documentText: '',
  });
  private readonly _context = signal<IAssistantContext | null>(null);
  private readonly _result = signal<IAssistantResult | null>(null);
  private readonly _stale = signal(false);
  private readonly _form = form(this._model, (path) => {
    required(path.prompt, { message: assistanceLoc.promptRequired });
    maxLength(path.prompt, 6_000);
    maxLength(path.model, 128);
  });
  public readonly model = this._model.asReadonly();
  public readonly context = this._context.asReadonly();
  public readonly result = this._result.asReadonly();
  public readonly stale = this._stale.asReadonly();
  public get form() {
    return this._form;
  }
  public selectProject(projectId: string): void {
    this._model.update((model) => ({ ...model, projectId }));
  }
  public setContext(value: IAssistantContext): void {
    this._context.set(value);
    this._model.update((model) => ({
      ...model,
      projectId: value.projectId,
      documentText: value.initialText,
    }));
    this._result.set(null);
    this._stale.set(false);
  }
  public markStale(): void {
    this._stale.set(true);
  }
  public setResult(value: IAssistantResult | null): void {
    this._result.set(value);
  }
}
