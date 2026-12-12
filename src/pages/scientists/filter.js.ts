import type { APIRoute } from 'astro'
import ts from 'typescript'
import source from '../../client/scientist-filters.ts?raw'

// Serve the self-contained filter on interaction, keeping the build loader off reading pages.
export const GET: APIRoute = () =>
  new Response(
    ts.transpileModule(source, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        removeComments: true,
      },
    }).outputText,
    { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } },
  )
