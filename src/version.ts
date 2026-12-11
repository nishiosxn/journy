import pkg from '../package.json';
declare const __JOURNY_BUILD__:string;
export const BUILD=__JOURNY_BUILD__;
export const VERSION='V'+pkg.version.replace(/\.0-rc\./,' RC');
