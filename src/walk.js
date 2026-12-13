'use strict';

/**
 * Walk animation logic module for 8-direction 12-frame walk cycles.
 * This module handles direction determination, frame indexing, anti-phase,
 * and direction consistency checks.
 * Does NOT handle rendering or asset loading - pure logic only.
 */

// 8 directions in order: S, SW, W, NW, N, NE, E, SE
const DIRECTIONS = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];

// Angle thresholds for direction determination (in radians)
// Each direction covers 45 degrees (π/4), centered on the direction angle
// Standard convention: 0 = East, π/2 = South, π = West, 3π/2 = North
const DIRECTION_ANGLES = {
  E:  Math.PI * 0 / 4,   // 0
  SE: Math.PI * 1 / 4,   // π/4
  S:  Math.PI * 2 / 4,   // π/2
  SW: Math.PI * 3 / 4,   // 3π/4
  W:  Math.PI * 4 / 4,   // π
  NW: Math.PI * 5 / 4,   // 5π/4
  N:  Math.PI * 6 / 4,   // 3π/2
  NE: Math.PI * 7 / 4    // 7π/4
};

// Mirror lookup: which directions are mirrors of each other
// Used for checking head/body/feet consistency when using mirrored sprites
const MIRROR_MAP = {
  S:  'N',
  SW: 'NE',
  W:  'E',
  NW: 'SE',
  N:  'S',
  NE: 'SW',
  E:  'W',
  SE: 'NW'
};

/**
 * Determine walk direction from velocity vector.
 * For square paths (cardinal only): only N, S, E, W are returned.
 * For diagonal paths: NE, NW, SE, SW are returned.
 * 
 * @param {number} vx - Velocity X component
 * @param {number} vy - Velocity Y component
 * @param {Object} options - Options
 * @param {boolean} options.allowDiagonal - Whether to allow diagonal directions (default: true)
 * @returns {string} One of 8 direction strings
 */
function getDirectionFromVelocity(vx, vy, options = {}) {
  const { allowDiagonal = true } = options;
  
  // Zero velocity - default to South
  if (vx === 0 && vy === 0) {
    return 'S';
  }
  
  const angle = Math.atan2(vy, vx); // Returns -π to π
  
  // Normalize to 0 to 2π
  const normalizedAngle = angle < 0 ? angle + 2 * Math.PI : angle;
  
  if (!allowDiagonal) {
    // Square path mode: only cardinal directions
    // Each cardinal direction gets 90-degree quadrant
    if (normalizedAngle >= 7 * Math.PI / 4 || normalizedAngle < Math.PI / 4) return 'E';
    if (normalizedAngle >= Math.PI / 4 && normalizedAngle < 3 * Math.PI / 4) return 'S';
    if (normalizedAngle >= 3 * Math.PI / 4 && normalizedAngle < 5 * Math.PI / 4) return 'W';
    return 'N'; // 5π/4 to 7π/4
  }
  
  // Diagonal mode: 8 directions, each 45 degrees
  // Find closest direction angle
  let minDiff = Infinity;
  let bestDir = 'S';
  
  for (const [dir, dirAngle] of Object.entries(DIRECTION_ANGLES)) {
    let diff = Math.abs(normalizedAngle - dirAngle);
    // Handle wrap-around
    diff = Math.min(diff, 2 * Math.PI - diff);
    if (diff < minDiff) {
      minDiff = diff;
      bestDir = dir;
    }
  }
  
  return bestDir;
}

/**
 * Calculate frame index for 12-frame walk cycle based on step frequency.
 * No frozen frames - continuous cycle.
 * 
 * @param {number} time - Current time in milliseconds
 * @param {number} stepFrequency - Steps per second (e.g., 2 = 2 steps/sec = 12 frames/sec)
 * @returns {number} Frame index 0-11 (maps to frames 1-12)
 */
function getFrameIndex(time, stepFrequency) {
  if (stepFrequency <= 0) return 0;
  
  // 12 frames per full cycle (2 steps), so frames per second = stepFrequency * 6
  // frame = floor(time * stepFrequency * 6 / 1000) % 12
  // Add small epsilon to handle floating point precision at frame boundaries
  const framesPerSecond = stepFrequency * 6;
  const frameIndex = Math.floor(time * framesPerSecond / 1000 + 1e-10) % 12;
  return frameIndex;
}

/**
 * Get the anti-phase limb pairing for a given frame.
 * Arms and legs are 180 degrees out of phase.
 * Frame 0-5: left leg forward, right arm forward
 * Frame 6-11: right leg forward, left arm forward
 * 
 * @param {number} frameIndex - Frame index 0-11
 * @returns {Object} Limb phase info
 */
function getLimbPhase(frameIndex) {
  const phase = frameIndex < 6 ? 0 : 1; // 0 = first half, 1 = second half
  
  return {
    leftLeg: phase === 0 ? 'forward' : 'backward',
    rightLeg: phase === 0 ? 'backward' : 'forward',
    leftArm: phase === 0 ? 'backward' : 'forward',  // Opposite to left leg
    rightArm: phase === 0 ? 'forward' : 'backward', // Opposite to right leg
    phase: phase
  };
}

/**
 * Check if head, body, and feet directions are all consistent for a given direction.
 * This is used to validate that sprites/assets have correct directional alignment.
 * 
 * @param {string} direction - Direction string (one of 8)
 * @param {Object} spriteDirections - Object with head, body, feet direction strings
 * @returns {boolean} True if all three match the declared direction
 */
function checkDirectionConsistency(direction, spriteDirections) {
  const { head, body, feet } = spriteDirections;
  
  // All three must match the declared direction
  return head === direction && body === direction && feet === direction;
}

/**
 * Get the mirror direction for a given direction.
 * Used when checking if a mirrored sprite can be used.
 * 
 * @param {string} direction - Direction string
 * @returns {string} Mirror direction
 */
function getMirrorDirection(direction) {
  return MIRROR_MAP[direction] || direction;
}

/**
 * Validate that a frame has no frozen pose (differs from adjacent frames).
 * This is a logic check - actual visual validation requires asset comparison.
 * 
 * @param {number} frameIndex - Current frame index 0-11
 * @param {number} prevFrameIndex - Previous frame index
 * @param {number} nextFrameIndex - Next frame index
 * @returns {boolean} True if frame is not frozen (differs from both neighbors)
 */
function isFrameDistinct(frameIndex, prevFrameIndex, nextFrameIndex) {
  return frameIndex !== prevFrameIndex && frameIndex !== nextFrameIndex;
}

/**
 * Check if diagonal directions are allowed for the current path segment.
 * Square paths (straight roads) only use cardinal directions.
 * Diagonal road segments use diagonal directions.
 * 
 * @param {string} roadType - 'square' or 'diagonal'
 * @returns {boolean} True if diagonal directions allowed
 */
function allowDiagonalForRoadType(roadType) {
  return roadType === 'diagonal';
}

/**
 * Get all 8 direction strings in order.
 * @returns {string[]} Array of 8 direction strings
 */
function getAllDirections() {
  return [...DIRECTIONS];
}

/**
 * Get the frame landmarks for the 12-frame cycle (for validation reference).
 * @returns {Object} Frame landmark descriptions
 */
function getFrameLandmarks() {
  return {
    0: 'Neutral/phase-a contact',
    1: 'Down/weight settling',
    2: 'Opposite contact preparation',
    3: 'Opposite foot contact',
    4: 'Neutral/phase-b contact',
    5: 'Down/weight settling',
    6: 'Original contact preparation',
    7: 'Original foot contact',
    8: 'Mid-stride state',
    9: 'Passing state',
    10: 'Pre-contact state',
    11: 'Final state immediately before frame 1'
  };
}

module.exports = {
  DIRECTIONS,
  DIRECTION_ANGLES,
  MIRROR_MAP,
  getDirectionFromVelocity,
  getFrameIndex,
  getLimbPhase,
  checkDirectionConsistency,
  getMirrorDirection,
  isFrameDistinct,
  allowDiagonalForRoadType,
  getAllDirections,
  getFrameLandmarks
};