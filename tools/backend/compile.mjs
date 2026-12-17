import { build } from 'esbuild';
import { transform } from '@swc/core';
import { readFile } from 'node:fs/promises';
import { basename, dirname, extname } from 'node:path';

/** Preserves the Nest runtime/schema metadata before bundling application-owned TypeScript. */
export async function compileBackend({ entry, outfile, splitting = false }) {
  return build({
    entryPoints: [entry],
    ...(splitting
      ? {
          outdir: dirname(outfile),
          entryNames: basename(outfile, extname(outfile)),
          chunkNames: 'chunks/[name]-[hash]',
          outExtension: { '.js': '.mjs' },
          splitting: true,
        }
      : { outfile }),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    packages: 'external',
    tsconfig: 'tsconfig.backend.json',
    sourcemap: true,
    metafile: true,
    logLevel: 'warning',
    plugins: [
      {
        name: 'nestjs-decorator-metadata',
        setup(builder) {
          builder.onLoad({ filter: /\.ts$/ }, async ({ path }) => {
            const output = await transform(await readFile(path, 'utf8'), {
              filename: path,
              jsc: {
                parser: { syntax: 'typescript', decorators: true },
                transform: { legacyDecorator: true, decoratorMetadata: true },
                target: 'es2022',
                keepClassNames: true,
              },
              module: { type: 'es6' },
              sourceMaps: 'inline',
            });
            return { contents: output.code, loader: 'js' };
          });
        },
      },
    ],
  });
}
