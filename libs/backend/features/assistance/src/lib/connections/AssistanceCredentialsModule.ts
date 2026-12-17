import { Module } from '@nestjs/common';
import { SessionApiKeyStore } from './SessionApiKeyStore.js';

/** Shared only with this feature's Intelligence module; no global secret registry. */
@Module({ providers: [SessionApiKeyStore], exports: [SessionApiKeyStore] })
export class AssistanceCredentialsModule {}
