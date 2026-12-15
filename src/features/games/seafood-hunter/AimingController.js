// Tracks where the phone's rear camera is pointing, as a view direction in degrees:
// yaw (turning left/right around the player, 0 = the "front" set at calibration) and
// pitch (looking up/down, 0 = horizon). Seafood is placed around the player in this
// 360° space and stays put; the player turns the phone to find it.
// TOUCH mode (no motion sensor / permission denied): drag the screen to look around.
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wrap180 = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;
const toRad = Math.PI / 180;
const PITCH_LIMIT = 55;

// Direction of the rear camera from DeviceOrientation (W3C ZXY Euler angles):
// world = Rz(alpha)·Rx(beta)·Ry(gamma)·(0, 0, -1); x = east, y = north, z = up.
function cameraDirection(alpha, beta, gamma) {
  const a = alpha * toRad; const b = beta * toRad; const g = gamma * toRad;
  const ux = -Math.sin(g);
  const uy = Math.sin(b) * Math.cos(g);
  const uz = -Math.cos(b) * Math.cos(g);
  const x = Math.cos(a) * ux - Math.sin(a) * uy;
  const y = Math.sin(a) * ux + Math.cos(a) * uy;
  return { heading: Math.atan2(x, y) / toRad, elevation: Math.asin(clamp(uz, -1, 1)) / toRad };
}

export class AimingController {
  constructor(onAim, onSensor) {
    this.onAim = onAim;
    this.onSensor = onSensor;
    this.mode = 'TOUCH';
    this.baselineHeading = null;
    this.lastDirection = null;
    this.view = { yaw: 0, pitch: 0 };
    this.sensorReported = false;
    this.useAbsolute = false;
    this.handleOrientation = this.handleOrientation.bind(this);
  }

  enableOrientation() {
    window.addEventListener('deviceorientation', this.handleOrientation, true);
    // Some Android browsers only report a heading on the "absolute" event.
    window.addEventListener('deviceorientationabsolute', this.handleOrientation, true);
  }

  disableOrientation() {
    window.removeEventListener('deviceorientation', this.handleOrientation, true);
    window.removeEventListener('deviceorientationabsolute', this.handleOrientation, true);
    this.mode = 'TOUCH';
    this.onSensor(false);
  }

  handleOrientation(event) {
    if (event.beta == null || event.gamma == null) return;
    // Android fires both "deviceorientation" (heading from an arbitrary zero) and
    // "deviceorientationabsolute" (heading from north). Mixing them made the view jump
    // back and forth between two zeros, so targets seemed to dash across the screen.
    // Once a usable absolute event arrives, only absolute events are used.
    const absoluteEvent = event.type === 'deviceorientationabsolute';
    if (absoluteEvent && event.alpha != null && !this.useAbsolute) {
      this.useAbsolute = true;
      this.lastAlpha = null; // re-anchor "front" below without a jump
    }
    if (absoluteEvent !== this.useAbsolute) return;

    // alpha (turning) can be missing for the first events on some devices: keep the last
    // known value rather than ignoring the sensor altogether.
    const firstRealAlpha = event.alpha != null && this.lastAlpha == null;
    if (event.alpha != null) this.lastAlpha = event.alpha;
    this.lastDirection = cameraDirection(this.lastAlpha ?? 0, event.beta, event.gamma);
    // (Re-)anchor "front" once a real heading arrives, keeping the current yaw so the
    // view does not jump.
    if (this.baselineHeading == null) this.baselineHeading = this.lastDirection.heading;
    else if (firstRealAlpha) this.baselineHeading = this.lastDirection.heading - this.view.yaw;
    if (!this.sensorReported) { this.sensorReported = true; this.onSensor(true); }
    if (this.mode !== 'ORIENTATION') return;
    this.setView(wrap180(this.lastDirection.heading - this.baselineHeading), this.lastDirection.elevation);
  }

  // Makes the current phone direction the "front" (yaw 0).
  calibrate() {
    if (!this.lastDirection) return false;
    this.baselineHeading = this.lastDirection.heading;
    this.setView(0, this.lastDirection.elevation);
    return true;
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'ORIENTATION') this.calibrate();
  }

  // TOUCH mode: drag by a fraction of the screen; dragging right looks left (like 360° photos).
  dragBy(fractionX, fractionY) {
    if (this.mode !== 'TOUCH') return;
    this.setView(wrap180(this.view.yaw - fractionX * 70), this.view.pitch + fractionY * 50);
  }

  setView(yaw, pitch) {
    this.view = { yaw, pitch: clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT) };
    this.onAim(this.view);
  }

  destroy() {
    this.disableOrientation();
  }
}
