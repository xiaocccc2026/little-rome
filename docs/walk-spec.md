# 8-Direction, 12-Frame Walk Acceptance Checklist

## Required output

- Produce a walk cycle for each of 8 directions:
  - S (south/down)
  - SW (south-west)
  - W (west/left)
  - NW (north-west)
  - N (north/up)
  - NE (north-east)
  - E (east/right)
  - SE (south-east)
- Use exactly 12 distinct frames per direction.
- Treat frames 1-12 as one seamless cycle; frame 12 must transition smoothly back to frame 1.
- Expose 96 unique walk frames in the final asset set (12 frames x 8 directions).
- Do not duplicate or reuse one frame as a substitute for another frame in the same direction.

## Directional alignment

For every frame, verify that all three tracked body regions face the same direction:

- **Head:** nose/face, hair silhouette, and visible facial features point in the direction.
- **Body:** torso, shoulder axis, and chest/back-facing cue point in the direction.
- **Feet:** both planted positions and stepping direction align with the direction of travel.

No frame may contain a head, body, or feet conflicting with the declared direction. Do not flip a frame for a left/right viewpoint that has not been drawn for that direction.

## 12-frame pose sequence

At minimum, the cycle must include these timing landmarks:

1. Neutral/phase-a contact
2. Down/weight settling
3. Opposite contact preparation
4. Opposite foot contact
5. Neutral/phase-b contact
6. Down/weight settling
7. Original contact preparation
8. Original foot contact
9. Mid-stride state
10. Passing state
11. Pre-contact state
12. Final state immediately before frame 1

The exact in-between poses may vary, but neighboring frames must show continuous progress through the cycle.

## Arm-leg anti-phase

- The arm opposite each leg must swing forward as that leg swings forward.
- The arm on the same side as a weight-bearing leg must swing rearward.
- Left and right limb phases must remain opposite at 180-degree phase separation.
- Arm motion must be clearly mirrored in the fore-and-aft axes rather than held static.
- Legs must alternate support and swing phases across the cycle.
- Do not synchronize a left arm and left leg into the same forward phase.

## No frozen frames

- Every frame must differ from the previous frame and from the frame following it.
- Arms, legs, torso, feet, or the combined silhouette must show measurable frame-to-frame motion.
- Keep at least subtle motion in each frame:
  - weight shift
  - leg/foot displacement
  - arm swing
  - torso counter-rotation
  - or equivalent head/hips/feet progression
- Identical pose plus identical limb positions across adjacent frames is a failure.
- Repeated midpoint/endpoint poses are allowed only at true timing landmarks and must still differ by direction-specific articulation or sub-pixel silhouette detail without making the cycle ambiguous.
- A frozen in-place playback, even if visually close, fails the acceptance check.

## Per-direction pass criteria

For each direction, mark pass only when:

- [ ] Exactly 12 frames are present.
- [ ] Frame order is 1 through 12.
- [ ] Head direction is correct in every frame.
- [ ] Body direction is correct in every frame.
- [ ] Feet direction is correct and travel direction is consistent.
- [ ] Arm-leg phases are anti-phase throughout.
- [ ] There are 12 visually distinct poses.
- [ ] Every frame advances toward the next frame in the cycle.
- [ ] Frame 12 loops cleanly into frame 1.
- [ ] No frame is frozen for consecutive playback steps.
- [ ] The silhouette remains recognizable and structurally coherent.

## Final acceptance

The walk animation is accepted only if all 8 direction checklists pass and the complete 96-frame set has no missing, duplicate, mislabeled, or direction-conflicting frame.
