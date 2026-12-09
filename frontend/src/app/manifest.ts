import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Timer23',
    short_name: 'Timer23',
    description: 'Daily To-Do & Swiss Focus Pomodoro Study Companion',
    start_url: '/home/',
    display: 'standalone',
    background_color: '#086288',
    theme_color: '#086288',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    shortcuts: [
      {
        name: 'Quick Swiss Focus',
        short_name: 'Focus Now',
        url: '/pomodoro/?autoStart=1&fullScreen=1',
      },
    ],
  };
}
