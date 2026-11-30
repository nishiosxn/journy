import pkg from '../package.json';
export const VERSION='V'+pkg.version.replace(/\.0-rc\./,' RC');
