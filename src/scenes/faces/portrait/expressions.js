/**
 * open: eyelids / squint: lower lid / arc: curve of a closed eye (1 = happy) / browY, browTilt
 * mouthOpen, mouthCurve (1 = smile), mouthWidth / blush / pupil: size, 0 = blank eyes / tear
 */
const NEUTRAL = { open: 0.9, squint: 0, arc: 0, browY: 0, browTilt: 0, mouthOpen: 0, mouthCurve: 0.1, mouthWidth: 0.8, blush: 0.25, pupil: 1, tear: 0 };

export const EXPRESSIONS = {
  neutral: NEUTRAL,
  smile: { ...NEUTRAL, open: 0.88, squint: 0.35, mouthCurve: 0.9, mouthWidth: 1.2, blush: 0.6 },
  happy: { ...NEUTRAL, open: 0, arc: 1, browY: 0.5, mouthOpen: 0.8, mouthCurve: 1, mouthWidth: 1.4, blush: 1 },
  angry: { ...NEUTRAL, open: 0.72, squint: 0.3, browY: -0.6, browTilt: 1, mouthOpen: 0.35, mouthCurve: -0.8, mouthWidth: 1.2, blush: 0, pupil: 0.75 },
  surprised: { ...NEUTRAL, open: 1.12, browY: 1, mouthOpen: 0.8, mouthCurve: 0, mouthWidth: 0.55, pupil: 0.6 },
  sad: { ...NEUTRAL, open: 0.66, browY: 0.2, browTilt: -1, mouthCurve: -0.7, mouthWidth: 0.8, blush: 0.5, pupil: 1.1, tear: 1 },
  smug: { ...NEUTRAL, open: 0.5, squint: 0.4, browY: 0.4, browTilt: 0.35, mouthCurve: 0.8, mouthWidth: 1, blush: 0.5 },
  void: { ...NEUTRAL, open: 1, browTilt: -0.3, mouthOpen: 0.12, mouthCurve: -0.1, mouthWidth: 0.6, blush: 0, pupil: 0 },
};

export const EXPRESSION_IDS = Object.keys(EXPRESSIONS);

/** Moves the pose toward a target expression. Returns nothing; pose is changed in place. */
export function easePose(pose, target, k) {
  for (const key in target) pose[key] += (target[key] - pose[key]) * k;
}
