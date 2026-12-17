import type { IAssistanceAuthState } from '../models/entities/IAssistanceAuthState.js';
import type { NativeConnectionId } from '../models/entities/NativeConnectionId.js';

/** Host-owned native seam. No provider process or SDK types cross the feature boundary. */
export abstract class AssistanceNativeBase {
  public abstract state(
    id: NativeConnectionId,
  ): 'connected' | 'not-checked' | 'unavailable' | 'disconnected';
  public abstract status(id: NativeConnectionId): Promise<boolean>;
  public abstract startLogin(
    id: NativeConnectionId,
    methodId: string,
  ): Promise<IAssistanceAuthState>;
  public abstract authState(operationId: string): IAssistanceAuthState;
  public abstract respond(
    operationId: string,
    interactionId: string,
    values: Record<string, string>,
  ): IAssistanceAuthState;
  public abstract cancelLogin(operationId: string): Promise<IAssistanceAuthState>;
  public abstract disconnect(id: NativeConnectionId): Promise<void>;
  public abstract execute(
    id: NativeConnectionId,
    prompt: string,
    model: string | undefined,
    structured: boolean,
    signal: AbortSignal,
  ): Promise<unknown>;
  public abstract dispose(): Promise<void>;
}
