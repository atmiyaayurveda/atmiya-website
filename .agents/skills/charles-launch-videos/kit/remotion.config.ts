import {Config} from '@remotion/cli/config';

// PNG frames and bt709 keep dark grounds and the accent colour from shifting in the H.264 export.
Config.setVideoImageFormat('png');
Config.setCodec('h264');
Config.setCrf(14);
Config.setColorSpace('bt709');
Config.setConcurrency(8);
