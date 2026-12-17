import { Module } from '@nestjs/common';
import { MappingModule } from '@pixel-brewery/archipel-platform-mapping';
import { SwaggerFeature } from '@pixel-brewery/archipel-platform-openapi';
import { ProjectsModule } from '@varynth/backend-projects';
import { PluginsController } from './controllers/PluginsController.js';
import { PluginMappingProfile } from './mappers/PluginMappingProfile.js';
import { PluginsRepository } from './repositories/PluginsRepository.js';
import { PluginsService } from './services/PluginsService.js';
import { PluginEventsService } from './events/PluginEventsService.js';

@SwaggerFeature({
  name: 'plugins',
  title: 'Varynth Local Plugins',
  description: 'Local immutable transform packages and transient validated proposals.',
  tag: 'Plugins',
  tags: ['Plugins'],
})
@Module({
  imports: [ProjectsModule, MappingModule.withProfiles([PluginMappingProfile])],
  controllers: [PluginsController],
  providers: [PluginsRepository, PluginsService, PluginEventsService],
  exports: [PluginsService, PluginEventsService],
})
export class PluginsModule {}
