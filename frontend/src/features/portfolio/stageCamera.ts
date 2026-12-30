/**
 * Where the camera of the hero's 3D stage stands and what it looks at.
 *
 * Plain numbers and one small projection, with no 3D library: the framing can be checked by
 * unit tests, and the scene (HeroAvatar3DStage) only reads these values.
 */

export type Point3 = [number, number, number];

export interface StageCamera {
  position: Point3;
  /** Vertical field of view, in degrees. */
  fov: number;
  /**
   * The point the camera looks at. It must be applied on every device: a mouse gets it
   * through the drag-to-turn control, a touch screen has no such control and would otherwise
   * look at the floor's centre and cut the head off.
   */
  target: Point3;
}

export type StageFraming = 'full' | 'face';

/** Floor of the stage and height of the character, in scene units. */
export const FLOOR_Y = -1.64;
export const AVATAR_HEIGHT = 3.3;
/** The whole scene group sits this far below the origin. */
export const STAGE_GROUP_Y = -0.05;
/** Height the portrait camera looks at: the character's chest. */
export const PORTRAIT_Y = 0.86;
/** Top of the character's head, in world space. */
export const HEAD_TOP_Y = FLOOR_Y + AVATAR_HEIGHT + STAGE_GROUP_Y;

/** Head and shoulders, used to take portraits of the character. */
const FACE: StageCamera = { position: [0, 1.32, 1.9], fov: 26, target: [0, 1.3, 0] };
/** The rigged character from mid-thigh up, as on the still picture that is shown first. */
const PORTRAIT: StageCamera = { position: [0, PORTRAIT_Y + 0.22, 4.35], fov: 34, target: [0, PORTRAIT_Y, 0] };
/** The flat picture character, whole body. */
const STANDEE: StageCamera = { position: [0, 0.22, 6.35], fov: 37, target: [0, 0, 0] };

export function stageCamera(framing: StageFraming, rigged: boolean): StageCamera {
  if (framing === 'face') return FACE;
  return rigged ? PORTRAIT : STANDEE;
}

/**
 * Where a point on the character's centre line (x = 0, z = 0) lands in the picture:
 * -1 is the bottom edge, 0 the middle, 1 the top edge. Outside that range it is cut off.
 */
export function pictureY(camera: StageCamera, worldY: number): number {
  const [, cameraY, cameraZ] = camera.position;
  const [, targetY, targetZ] = camera.target;
  // Direction the camera looks in, and the "up" direction at a right angle to it (the
  // camera does not lean sideways, so both lie in the y-z plane).
  const lookY = targetY - cameraY;
  const lookZ = targetZ - cameraZ;
  const length = Math.hypot(lookY, lookZ);
  const forwardY = lookY / length;
  const forwardZ = lookZ / length;
  const upY = -forwardZ;
  const upZ = forwardY;

  const toPointY = worldY - cameraY;
  const toPointZ = -cameraZ;
  const depth = toPointY * forwardY + toPointZ * forwardZ;
  const height = toPointY * upY + toPointZ * upZ;
  return height / depth / Math.tan((camera.fov * Math.PI) / 360);
}
