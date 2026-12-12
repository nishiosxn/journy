import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({base:'./',publicDir:false,build:{outDir:resolve('../../dist/piper'),emptyOutDir:true,lib:{entry:resolve('worker.js'),formats:['es'],fileName:()=> 'worker.js'},rollupOptions:{output:{inlineDynamicImports:true}}}});
