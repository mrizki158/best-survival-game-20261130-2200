// Keyboard + mouse for Stormcoast. Tracks held keys, click positions in world
// coordinates (through the camera), and one-shot presses the game loop consumes.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseX = 0; this.mouseY = 0;
    this.mouseWorldX = 0; this.mouseWorldY = 0;
    this.clicked = false;
    this.clickedWorldX = 0; this.clickedWorldY = 0;
    this.rightClicked = false;
    this.wheel = 0;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.clicked = true;
        this.clickedWorldX = this.mouseWorldX;
        this.clickedWorldY = this.mouseWorldY;
      } else if (e.button === 2) {
        this.rightClicked = true;
      }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  }

  down(key) { return this.keys.has(key.toLowerCase()); }
  // True once for the frame the key went down; the loop clears it every tick.
  wasPressed(key) { return this.pressed.has(key.toLowerCase()); }
  axisX() { return (this.down('d') || this.down('arrowright') ? 1 : 0) - (this.down('a') || this.down('arrowleft') ? 1 : 0); }
  axisY() { return (this.down('s') || this.down('arrowdown') ? 1 : 0) - (this.down('w') || this.down('arrowup') ? 1 : 0); }

  // Camera-aware mouse: call once per frame with the camera's top-left corner.
  updateWorldMouse(camX, camY) {
    this.mouseWorldX = camX + this.mouseX;
    this.mouseWorldY = camY + this.mouseY;
  }
  endFrame() {
    this.pressed.clear();
    this.clicked = false;
    this.rightClicked = false;
    this.wheel = 0;
  }
}
