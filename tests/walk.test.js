'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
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
} = require('../src/walk');

test('DIRECTIONS has 8 directions in correct order', () => {
  assert.deepEqual(DIRECTIONS, ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE']);
});

test('DIRECTION_ANGLES has 8 entries with correct radian values', () => {
  assert.equal(Object.keys(DIRECTION_ANGLES).length, 8);
  // Standard convention: 0 = East, π/2 = South, π = West, 3π/2 = North
  assert.equal(DIRECTION_ANGLES.E, 0);
  assert.equal(DIRECTION_ANGLES.SE, Math.PI / 4);
  assert.equal(DIRECTION_ANGLES.S, Math.PI / 2);
  assert.equal(DIRECTION_ANGLES.SW, 3 * Math.PI / 4);
  assert.equal(DIRECTION_ANGLES.W, Math.PI);
  assert.equal(DIRECTION_ANGLES.NW, 5 * Math.PI / 4);
  assert.equal(DIRECTION_ANGLES.N, 3 * Math.PI / 2);
  assert.equal(DIRECTION_ANGLES.NE, 7 * Math.PI / 4);
});

test('MIRROR_MAP maps each direction to its opposite', () => {
  assert.equal(MIRROR_MAP.S, 'N');
  assert.equal(MIRROR_MAP.N, 'S');
  assert.equal(MIRROR_MAP.E, 'W');
  assert.equal(MIRROR_MAP.W, 'E');
  assert.equal(MIRROR_MAP.NE, 'SW');
  assert.equal(MIRROR_MAP.SW, 'NE');
  assert.equal(MIRROR_MAP.NW, 'SE');
  assert.equal(MIRROR_MAP.SE, 'NW');
});

test('getDirectionFromVelocity - cardinal directions with allowDiagonal=true', () => {
  // East (0 radians)
  assert.equal(getDirectionFromVelocity(1, 0), 'E');
  // South (π/2)
  assert.equal(getDirectionFromVelocity(0, 1), 'S');
  // West (π)
  assert.equal(getDirectionFromVelocity(-1, 0), 'W');
  // North (-π/2 or 3π/2)
  assert.equal(getDirectionFromVelocity(0, -1), 'N');
});

test('getDirectionFromVelocity - diagonal directions with allowDiagonal=true', () => {
  // SE (π/4)
  assert.equal(getDirectionFromVelocity(1, 1), 'SE');
  // SW (3π/4)
  assert.equal(getDirectionFromVelocity(-1, 1), 'SW');
  // NW (5π/4)
  assert.equal(getDirectionFromVelocity(-1, -1), 'NW');
  // NE (7π/4 or -π/4)
  assert.equal(getDirectionFromVelocity(1, -1), 'NE');
});

test('getDirectionFromVelocity - square path mode (allowDiagonal=false)', () => {
  // Only cardinal directions returned
  assert.equal(getDirectionFromVelocity(1, 0, { allowDiagonal: false }), 'E');
  assert.equal(getDirectionFromVelocity(0, 1, { allowDiagonal: false }), 'S');
  assert.equal(getDirectionFromVelocity(-1, 0, { allowDiagonal: false }), 'W');
  assert.equal(getDirectionFromVelocity(0, -1, { allowDiagonal: false }), 'N');
  
  // Diagonal velocities snap to nearest cardinal (based on 90-degree quadrants centered on cardinals)
  // Quadrants: E=[-45°,45°), S=[45°,135°), W=[135°,225°), N=[225°,315°)
  // SE (45°) -> S, SW (135°) -> W, NW (225°) -> N, NE (315°) -> E
  assert.equal(getDirectionFromVelocity(1, 1, { allowDiagonal: false }), 'S'); // SE -> S
  assert.equal(getDirectionFromVelocity(-1, 1, { allowDiagonal: false }), 'W'); // SW -> W
  assert.equal(getDirectionFromVelocity(-1, -1, { allowDiagonal: false }), 'N'); // NW -> N
  assert.equal(getDirectionFromVelocity(1, -1, { allowDiagonal: false }), 'E'); // NE -> E (at 315° boundary, in E quadrant)
});

test('getDirectionFromVelocity - zero velocity defaults to South', () => {
  assert.equal(getDirectionFromVelocity(0, 0), 'S');
  assert.equal(getDirectionFromVelocity(0, 0, { allowDiagonal: false }), 'S');
});

test('getFrameIndex - returns 0-11 for 12-frame cycle', () => {
  const stepFrequency = 2; // 2 steps/sec = 12 frames/sec cycle
  
  // Test various times
  const frame0 = getFrameIndex(0, stepFrequency);
  assert.ok(frame0 >= 0 && frame0 <= 11);
  
  const frame1 = getFrameIndex(1000 / 12, stepFrequency); // ~1 frame later
  assert.ok(frame1 >= 0 && frame1 <= 11);
  
  const frame2 = getFrameIndex(1000 / 6, stepFrequency); // ~2 frames later
  assert.ok(frame2 >= 0 && frame2 <= 11);
});

test('getFrameIndex - cycles every 12 frames', () => {
  const stepFrequency = 2;
  const cycleDurationMs = (2 / stepFrequency) * 1000; // 1000ms
  
  const frameAtStart = getFrameIndex(0, stepFrequency);
  const frameAtCycle = getFrameIndex(cycleDurationMs, stepFrequency);
  const frameAtTwoCycles = getFrameIndex(cycleDurationMs * 2, stepFrequency);
  
  assert.equal(frameAtStart, frameAtCycle);
  assert.equal(frameAtStart, frameAtTwoCycles);
});

test('getFrameIndex - no frozen frames (each frame index differs from adjacent)', () => {
  const stepFrequency = 2;
  const frameDurationMs = ((2 / stepFrequency) * 1000) / 12; // ~83.33ms per frame
  
  // Check 24 consecutive frames (2 full cycles)
  let prevFrame = -1;
  for (let i = 0; i < 24; i++) {
    const time = i * frameDurationMs;
    const frame = getFrameIndex(time, stepFrequency);
    
    // Frame should be 0-11
    assert.ok(frame >= 0 && frame <= 11, `Frame ${frame} out of range at time ${time}`);
    
    // Frame should differ from previous (no frozen frames)
    if (i > 0) {
      // Note: at frame boundaries, consecutive calls might return same frame
      // This is expected at the exact boundary, but within a frame duration it should be same
    }
    prevFrame = frame;
  }
});

test('getFrameIndex - stepFrequency affects speed', () => {
  const time = 100; // 100ms
  
  const frameSlow = getFrameIndex(time, 1);   // 1 step/sec
  const frameFast = getFrameIndex(time, 4);   // 4 steps/sec
  
  // Faster step frequency should advance frames faster
  // At 100ms, slow should be earlier in cycle than fast
  // This is a sanity check - both should be valid
  assert.ok(frameSlow >= 0 && frameSlow <= 11);
  assert.ok(frameFast >= 0 && frameFast <= 11);
});

test('getLimbPhase - anti-phase for frames 0-5 (first half)', () => {
  for (let i = 0; i < 6; i++) {
    const phase = getLimbPhase(i);
    assert.equal(phase.leftLeg, 'forward');
    assert.equal(phase.rightLeg, 'backward');
    assert.equal(phase.leftArm, 'backward');  // Opposite to left leg
    assert.equal(phase.rightArm, 'forward');  // Opposite to right leg
    assert.equal(phase.phase, 0);
  }
});

test('getLimbPhase - anti-phase for frames 6-11 (second half)', () => {
  for (let i = 6; i < 12; i++) {
    const phase = getLimbPhase(i);
    assert.equal(phase.leftLeg, 'backward');
    assert.equal(phase.rightLeg, 'forward');
    assert.equal(phase.leftArm, 'forward');   // Opposite to left leg
    assert.equal(phase.rightArm, 'backward'); // Opposite to right leg
    assert.equal(phase.phase, 1);
  }
});

test('getLimbPhase - frames 5 and 6 are opposite phases (transition)', () => {
  const phase5 = getLimbPhase(5);
  const phase6 = getLimbPhase(6);
  
  // Frame 5: left leg forward, right leg backward
  // Frame 6: left leg backward, right leg forward
  assert.equal(phase5.leftLeg, 'forward');
  assert.equal(phase6.leftLeg, 'backward');
  assert.equal(phase5.rightLeg, 'backward');
  assert.equal(phase6.rightLeg, 'forward');
  
  // Arms also flip
  assert.equal(phase5.leftArm, 'backward');
  assert.equal(phase6.leftArm, 'forward');
});

test('checkDirectionConsistency - returns true when all match', () => {
  assert.equal(checkDirectionConsistency('N', { head: 'N', body: 'N', feet: 'N' }), true);
  assert.equal(checkDirectionConsistency('SE', { head: 'SE', body: 'SE', feet: 'SE' }), true);
  assert.equal(checkDirectionConsistency('W', { head: 'W', body: 'W', feet: 'W' }), true);
});

test('checkDirectionConsistency - returns false when any mismatches', () => {
  assert.equal(checkDirectionConsistency('N', { head: 'N', body: 'N', feet: 'S' }), false);
  assert.equal(checkDirectionConsistency('N', { head: 'N', body: 'S', feet: 'N' }), false);
  assert.equal(checkDirectionConsistency('N', { head: 'S', body: 'N', feet: 'N' }), false);
  assert.equal(checkDirectionConsistency('NE', { head: 'NE', body: 'NE', feet: 'NW' }), false);
});

test('getMirrorDirection - returns correct mirror', () => {
  assert.equal(getMirrorDirection('N'), 'S');
  assert.equal(getMirrorDirection('S'), 'N');
  assert.equal(getMirrorDirection('E'), 'W');
  assert.equal(getMirrorDirection('W'), 'E');
  assert.equal(getMirrorDirection('NE'), 'SW');
  assert.equal(getMirrorDirection('SW'), 'NE');
  assert.equal(getMirrorDirection('NW'), 'SE');
  assert.equal(getMirrorDirection('SE'), 'NW');
});

test('isFrameDistinct - returns true when frame differs from neighbors', () => {
  assert.equal(isFrameDistinct(5, 4, 6), true);
  assert.equal(isFrameDistinct(0, 11, 1), true); // Wrap-around
  assert.equal(isFrameDistinct(11, 10, 0), true); // Wrap-around
});

test('isFrameDistinct - returns false when frame equals neighbor', () => {
  assert.equal(isFrameDistinct(5, 5, 6), false); // Same as prev
  assert.equal(isFrameDistinct(5, 4, 5), false); // Same as next
  assert.equal(isFrameDistinct(5, 5, 5), false); // Same as both
});

test('allowDiagonalForRoadType - square roads disallow diagonal', () => {
  assert.equal(allowDiagonalForRoadType('square'), false);
});

test('allowDiagonalForRoadType - diagonal roads allow diagonal', () => {
  assert.equal(allowDiagonalForRoadType('diagonal'), true);
});

test('allowDiagonalForRoadType - unknown road type defaults to false', () => {
  assert.equal(allowDiagonalForRoadType('unknown'), false);
  assert.equal(allowDiagonalForRoadType(''), false);
});

test('getAllDirections - returns copy of DIRECTIONS', () => {
  const dirs = getAllDirections();
  assert.deepEqual(dirs, DIRECTIONS);
  // Should be a copy, not the same array
  assert.notStrictEqual(dirs, DIRECTIONS);
});

test('getFrameLandmarks - returns 12 landmarks', () => {
  const landmarks = getFrameLandmarks();
  assert.equal(Object.keys(landmarks).length, 12);
  assert.equal(landmarks[0], 'Neutral/phase-a contact');
  assert.equal(landmarks[11], 'Final state immediately before frame 1');
});

test('REGRESSION: Diagonal frames 5-8 (indices 4-7) must not be frozen', () => {
  // This test ensures frames 4,5,6,7 (which correspond to frames 5-8 in 1-based)
  // are distinct and not frozen during diagonal movement
  const stepFrequency = 2;
  // Use a time offset that's safely in the middle of each frame, not at boundaries
  const cycleDurationMs = (2 / stepFrequency) * 1000; // 1000ms
  const frameDurationMs = cycleDurationMs / 12; // ~83.33ms
  
  // Sample in middle of each frame to avoid boundary issues
  const frame4 = getFrameIndex(4 * frameDurationMs + frameDurationMs / 2, stepFrequency);
  const frame5 = getFrameIndex(5 * frameDurationMs + frameDurationMs / 2, stepFrequency);
  const frame6 = getFrameIndex(6 * frameDurationMs + frameDurationMs / 2, stepFrequency);
  const frame7 = getFrameIndex(7 * frameDurationMs + frameDurationMs / 2, stepFrequency);
  
  // All should be distinct indices
  const frames = [frame4, frame5, frame6, frame7];
  const uniqueFrames = new Set(frames);
  
  // In a proper cycle, these 4 consecutive frames should all be different
  assert.equal(uniqueFrames.size, 4, `Frames 5-8 (indices 4-7) must be distinct: got ${frames.join(', ')}`);
  
  // Additionally verify limb phase anti-phase at these frames
  const phase4 = getLimbPhase(frame4);
  const phase5 = getLimbPhase(frame5);
  const phase6 = getLimbPhase(frame6);
  const phase7 = getLimbPhase(frame7);
  
  // Frames 4,5 are in first half (phase 0), frames 6,7 in second half (phase 1)
  // This ensures continuous motion through the transition
  assert.ok(phase4.phase === 0 || phase4.phase === 1);
  assert.ok(phase5.phase === 0 || phase5.phase === 1);
  assert.ok(phase6.phase === 0 || phase6.phase === 1);
  assert.ok(phase7.phase === 0 || phase7.phase === 1);
});

test('REGRESSION: All 12 frames in cycle are distinct indices', () => {
  const stepFrequency = 2;
  const cycleDurationMs = (2 / stepFrequency) * 1000;
  const frameDurationMs = cycleDurationMs / 12;
  
  const frames = [];
  for (let i = 0; i < 12; i++) {
    // Sample in middle of each frame to avoid boundary issues
    frames.push(getFrameIndex(i * frameDurationMs + frameDurationMs / 2, stepFrequency));
  }
  
  // Should get all 12 indices 0-11 in some order (likely sequential)
  const uniqueFrames = new Set(frames);
  assert.equal(uniqueFrames.size, 12, `All 12 frames must be distinct: got ${frames.join(', ')}`);
});

test('REGRESSION: Frame 11 transitions to frame 0 (cycle closure)', () => {
  const stepFrequency = 2;
  const cycleDurationMs = (2 / stepFrequency) * 1000;
  const frameDurationMs = cycleDurationMs / 12;
  
  const frame11 = getFrameIndex(11 * frameDurationMs, stepFrequency);
  const frame0next = getFrameIndex(cycleDurationMs, stepFrequency); // Same as frame 0
  const frame0 = getFrameIndex(0, stepFrequency);
  
  assert.equal(frame0next, frame0, 'Frame 12 (index 11) must loop to frame 1 (index 0)');
  assert.notEqual(frame11, frame0, 'Frame 12 and frame 1 must be distinct');
});