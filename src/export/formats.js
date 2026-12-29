/**
 * The first one is the default: in tests/recording.html VP8 kept up with 1080p60 and VP9 did not.
 * Which ones work depends on the browser and the system.
 */
const CANDIDATES = [
  { id: 'webm-vp8', label: 'WebM, VP8', ext: 'webm', video: 'vp8', audio: 'opus' },
  { id: 'webm-vp9', label: 'WebM, VP9 (heavier)', ext: 'webm', video: 'vp9', audio: 'opus' },
  { id: 'mp4-aac', label: 'MP4, H.264', ext: 'mp4', video: 'avc1.64002A', audio: 'mp4a.40.2' },
  { id: 'mp4-opus', label: 'MP4, H.264 with Opus sound', ext: 'mp4', video: 'avc1.64002A', audio: 'opus' },
];

export const mimeOf = ({ ext, video, audio }, withSound) => `video/${ext};codecs=${withSound ? `${video},${audio}` : video}`;

/** The formats this browser says it can record. */
export const FORMATS = CANDIDATES.filter((f) => globalThis.MediaRecorder?.isTypeSupported(mimeOf(f, true)));

export const hasContainer = (ext) => FORMATS.some((f) => f.ext === ext);
