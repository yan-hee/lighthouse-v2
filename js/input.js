// Mouse and keyboard listeners. Calls unlockAudio() on any real user
// interaction since browsers block audio until a gesture happens.

function setupInput() {
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("mousemove", (e) => {
    STATE.mouse.x = e.clientX;
    STATE.mouse.y = e.clientY;
  });

  window.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    unlockAudio();
    STATE.mouse.down = true;
    if (!STATE.gameOver && !STATE.gameWon && !STATE.paused) onAttackInputDown();
  });

  window.addEventListener("mouseup", (e) => {
    if (e.button !== 0) return;
    STATE.mouse.down = false;
    if (!STATE.gameOver && !STATE.gameWon && !STATE.paused) onAttackInputUp();
  });

  window.addEventListener("keydown", (e) => {
    unlockAudio();
    if (e.code === "Tab") {
      e.preventDefault();
      STATE.controlMode = STATE.controlMode === "mouse" ? "keyboard" : "mouse";
      const el = document.getElementById("modeDisplay");
      if (el) el.textContent = STATE.controlMode === "mouse" ? "Mouse" : "Keyboard";
    }
    if (e.code === "KeyA" || e.code === "ArrowLeft")  STATE.keys.left  = true;
    if (e.code === "KeyD" || e.code === "ArrowRight") STATE.keys.right = true;
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "KeyA" || e.code === "ArrowLeft")  STATE.keys.left  = false;
    if (e.code === "KeyD" || e.code === "ArrowRight") STATE.keys.right = false;
  });
}
