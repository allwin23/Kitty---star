let wakeLockSentinel: any = null;
let noSleepVideo: HTMLVideoElement | null = null;
let noSleepStream: MediaStream | null = null;
let noSleepPulseTimer: ReturnType<typeof setInterval> | null = null;

function startNoSleepVideoFallback(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  try {
    if (noSleepVideo && !noSleepVideo.paused) {
      return true;
    }

    if (!noSleepVideo) {
      const canvas = document.createElement('canvas');
      canvas.width = 2;
      canvas.height = 2;
      const ctx = canvas.getContext('2d');
      let flip = false;
      const drawFrame = () => {
        if (!ctx) return;
        ctx.fillStyle = flip ? '#086288' : '#086289';
        flip = !flip;
        ctx.fillRect(0, 0, 2, 2);
      };
      drawFrame();

      const captureFn = (canvas as any).captureStream || (canvas as any).mozCaptureStream;
      if (typeof captureFn !== 'function') {
        return false;
      }

      noSleepStream = captureFn.call(canvas, 1) as MediaStream;
      const video = document.createElement('video');
      video.setAttribute('playsinline', '');
      video.setAttribute('muted', '');
      video.setAttribute('loop', '');
      video.setAttribute('aria-hidden', 'true');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.srcObject = noSleepStream;
      video.style.position = 'fixed';
      video.style.width = '1px';
      video.style.height = '1px';
      video.style.bottom = '0';
      video.style.right = '0';
      video.style.opacity = '0.001';
      video.style.pointerEvents = 'none';
      document.body.appendChild(video);
      noSleepVideo = video;

      if (!noSleepPulseTimer) {
        noSleepPulseTimer = setInterval(drawFrame, 5000);
      }
    }

    const playPromise = noSleepVideo.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

function stopNoSleepVideoFallback(): void {
  if (noSleepPulseTimer) {
    clearInterval(noSleepPulseTimer);
    noSleepPulseTimer = null;
  }
  if (noSleepVideo) {
    try {
      noSleepVideo.pause();
      noSleepVideo.srcObject = null;
      noSleepVideo.remove();
    } catch {
      // Ignore
    }
    noSleepVideo = null;
  }
  if (noSleepStream) {
    try {
      noSleepStream.getTracks().forEach((track) => track.stop());
    } catch {
      // Ignore
    }
    noSleepStream = null;
  }
}

export function isScreenWakeLockActive(): boolean {
  const nativeActive = wakeLockSentinel !== null && !wakeLockSentinel.released;
  const videoActive = noSleepVideo !== null && !noSleepVideo.paused;
  return nativeActive || videoActive;
}

export async function requestScreenWakeLock(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  let acquiredNative = false;
  if ('wakeLock' in navigator) {
    try {
      if (!wakeLockSentinel || wakeLockSentinel.released) {
        wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
        });
      }
      acquiredNative = true;
    } catch {
      // Fall through to video fallback (e.g. non-HTTPS LAN URL or battery saver prompt)
    }
  }

  // Always engage hidden silent media fallback when native Wake Lock is unavailable (e.g. http://192.168.x.x)
  const acquiredFallback = acquiredNative ? false : startNoSleepVideoFallback();
  return acquiredNative || acquiredFallback;
}

export async function releaseScreenWakeLock(): Promise<void> {
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore
    }
    wakeLockSentinel = null;
  }
  stopNoSleepVideoFallback();
}
