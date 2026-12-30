import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  AVATAR_HEIGHT,
  FLOOR_Y,
  HEAD_TOP_Y,
  PORTRAIT_Y,
  pictureY,
  stageCamera,
  type StageCamera,
} from '@/features/portfolio/stageCamera';

/** The same answer from the 3D library itself, to prove the small projection above is right. */
function pictureYByThree(view: StageCamera, worldY: number): number {
  const camera = new PerspectiveCamera(view.fov, 1, 0.1, 100);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return new Vector3(0, worldY, 0).project(camera).y;
}

describe('the hero stage camera', () => {
  const portrait = stageCamera('full', true);

  it('frames the rigged character from mid-thigh up, with the whole head in the picture', () => {
    const headTop = pictureY(portrait, HEAD_TOP_Y);
    // Inside the picture, with clear room above the hair.
    expect(headTop).toBeGreaterThan(0.4);
    expect(headTop).toBeLessThan(0.8);
    // The chest is near the middle, the hips are in, the feet are below the bottom edge.
    expect(Math.abs(pictureY(portrait, PORTRAIT_Y))).toBeLessThan(0.05);
    expect(pictureY(portrait, FLOOR_Y + AVATAR_HEIGHT * 0.5)).toBeGreaterThan(-1);
    expect(pictureY(portrait, FLOOR_Y)).toBeLessThan(-1);
  });

  it('looks at the chest, not at the floor centre: aimed at the origin the head would be cut off', () => {
    // This is what a touch screen showed before the aim was applied on every device.
    const aimedAtOrigin: StageCamera = { ...portrait, target: [0, 0, 0] };
    expect(pictureY(aimedAtOrigin, HEAD_TOP_Y)).toBeGreaterThan(1);
    expect(portrait.target).toEqual([0, PORTRAIT_Y, 0]);
  });

  it('the face view holds the whole head too', () => {
    const face = stageCamera('face', true);
    expect(pictureY(face, HEAD_TOP_Y)).toBeLessThan(0.95);
    expect(pictureY(face, HEAD_TOP_Y)).toBeGreaterThan(0.3);
    expect(stageCamera('face', false)).toBe(face);
  });

  it('the flat picture character is shown whole, looking at the centre of the stage', () => {
    const standee = stageCamera('full', false);
    expect(standee.target).toEqual([0, 0, 0]);
    expect(pictureY(standee, FLOOR_Y)).toBeGreaterThan(-1);
    expect(pictureY(standee, FLOOR_Y + AVATAR_HEIGHT)).toBeLessThan(1);
  });

  it.each([
    ['portrait, head top', stageCamera('full', true), HEAD_TOP_Y],
    ['portrait, floor', stageCamera('full', true), FLOOR_Y],
    ['face, head top', stageCamera('face', true), HEAD_TOP_Y],
    ['whole body, floor', stageCamera('full', false), FLOOR_Y],
    ['whole body, middle', stageCamera('full', false), 0.4],
  ])('agrees with the 3D library on where a point lands: %s', (_case, view, worldY) => {
    expect(pictureY(view, worldY)).toBeCloseTo(pictureYByThree(view, worldY), 4);
  });
});
