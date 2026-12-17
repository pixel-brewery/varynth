import { Module } from '@nestjs/common';
import { SwaggerFeature } from '@pixel-brewery/archipel-platform-openapi';

/** Concrete Nest owner carrying feature-discovery metadata without a static factory contract. */
@SwaggerFeature({
  name: 'assistance',
  title: 'Varynth Assistance',
  description: 'Explicit optional AI connections and transient design-system suggestions.',
  tag: 'Assistance',
  tags: ['Assistance'],
})
@Module({})
export class AssistanceFeatureModule {}
