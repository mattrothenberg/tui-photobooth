/**
 * Webcam capture using imagesnap CLI
 */

const PHOTO_PATH = "/tmp/photobooth.jpg";

/**
 * Capture a photo from the webcam
 * Uses imagesnap with a 1 second warmup delay
 */
export async function capturePhoto(): Promise<string> {
  // Clean up any existing photo
  const file = Bun.file(PHOTO_PATH);
  if (await file.exists()) {
    await Bun.$`rm ${PHOTO_PATH}`.quiet();
  }

  // -w 1 = 1 second warmup for camera
  const proc = Bun.spawn(["imagesnap", "-w", "1", PHOTO_PATH]);
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(`imagesnap exited with code ${exitCode}`);
  }

  if (!(await Bun.file(PHOTO_PATH).exists())) {
    throw new Error("Photo was not saved");
  }

  return PHOTO_PATH;
}
