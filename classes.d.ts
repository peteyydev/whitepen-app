/* Parts of the app's own objects that are only made once they are needed, so the checker doesn't see them being made. */
import type { steps } from './src/steps.js';
import type { Spring } from './src/spring.js';
type Steps = typeof steps;
declare module './src/hello.js' {
  /* The rest of the welcome is kept in steps.js, and joins Hello as the app opens. */
  interface Hello extends Steps { boxes: any[]; guide: any; still: any; tried: any; tries: any; letter: any; }
}
declare module './src/blueprint.js' {
  interface Blueprint { undos: any; zooms: any; seek: any; dim: Spring; homing: Spring; }
}
declare module './src/home.js' {
  interface Home { top: any; box: any; ready: boolean; }
}
