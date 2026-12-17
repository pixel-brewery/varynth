import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Inject,
  Param,
  Put,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { LocalHostAccess } from '@varynth/backend-core';
import { ProjectFoldersService, ProjectsExceptionFilter } from '@varynth/backend-projects';
import { isAbsolute } from 'node:path';
import type { Request } from 'express';
import { z } from 'zod';

const identitySchema = z.strictObject({ id: z.uuid() });
const bindingSchema = z.strictObject({
  parentDirectory: z.string().min(1).max(4096).refine(isAbsolute),
  expectedRevision: z.int().positive(),
});
type NativeProjectIdentity = z.output<typeof identitySchema>;
type NativeFolderBinding = z.output<typeof bindingSchema>;

/** Native-only transport: a renderer session never grants a destination filesystem path. */
@ApiExcludeController()
@UseFilters(ProjectsExceptionFilter)
@Controller('native/project-folders')
export class NativeProjectFoldersController {
  public constructor(
    @Inject(LocalHostAccess) private readonly _access: LocalHostAccess,
    @Inject(ProjectFoldersService) private readonly _folders: ProjectFoldersService,
  ) {}

  @Put(':id')
  @HttpCode(204)
  public async bind(
    @Req() request: Request,
    @Param({ schema: identitySchema }) identity: NativeProjectIdentity,
    @Body({ schema: bindingSchema }) input: NativeFolderBinding,
  ): Promise<void> {
    if (!this._access.isHostRequest(request)) throw new ForbiddenException();
    await this._folders.bind(identity.id, input.parentDirectory, input.expectedRevision);
  }
}
