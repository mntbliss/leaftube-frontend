// The chessboard behind the windows. It is still until a drop lands, then the squares pass the ripple on.
const chessboard = (() => {
  const canvas = $("#board");
  const context = canvas.getContext("2d");
  const isStill = matchMedia("(prefers-reduced-motion: reduce)");
  const square = 56;
  const fallTime = 0.5,
    fallHeight = 190;
  const rippleSpeed = 430,
    rippleWidth = 85,
    rippleTime = 3.4;
  const maxDrops = 8;
  let colors,
    drops = [],
    isRunning = false,
    lastFrame = 0,
    dripping = 0;

  // How much a square feels all the ripples, from 0 to 1.
  function feel(x, y) {
    let sum = 0;
    for (const drop of drops) {
      if (drop.time <= 0) continue;
      const away = (Math.hypot(x - drop.x, y - drop.y) - drop.time * rippleSpeed) / rippleWidth;
      if (Math.abs(away) < 2.4) sum += Math.exp(-away * away - drop.time * 1.25) * drop.power;
    }
    return Math.min(1, sum);
  }

  function drawSquare(column, row) {
    const x = (column + 0.5) * square,
      y = (row + 0.5) * square;
    const isColored = (column + row) % 2 === 1;
    const amount = feel(x, y);
    if (amount < 0.03) {
      context.fillStyle = colors.two;
      if (isColored) context.fillRect(column * square, row * square, square, square);
      return;
    }
    context.beginPath();
    if (isColored) {
      const size = square * (1 - 0.42 * amount);
      context.roundRect(x - size / 2, y - size / 2, size, size, (size / 2) * Math.min(1, amount * 1.3));
      context.fillStyle = colors.two;
      context.fill();
      context.globalAlpha = amount * 0.75;
    } else {
      context.arc(x, y, square * 0.17 * amount, 0, Math.PI * 2);
      context.globalAlpha = amount;
    }
    context.fillStyle = colors.accent;
    context.fill();
    context.globalAlpha = 1;
  }

  function drawFalling(drop) {
    const done = 1 + drop.time / fallTime;
    const x = drop.x,
      y = drop.y - fallHeight * (1 - done * done),
      r = 6.5;
    context.globalAlpha = Math.min(1, done * 4);
    context.fillStyle = colors.accent;
    context.beginPath();
    context.moveTo(x, y - r * 2.4);
    context.bezierCurveTo(x + r * 0.35, y - r * 1.3, x + r, y - r * 0.7, x + r, y);
    context.arc(x, y, r, 0, Math.PI);
    context.bezierCurveTo(x - r, y - r * 0.7, x - r * 0.35, y - r * 1.3, x, y - r * 2.4);
    context.fill();
    context.globalAlpha = 1;
  }

  function paint() {
    context.fillStyle = colors.one;
    context.fillRect(0, 0, innerWidth, innerHeight);
    for (let row = 0; row * square < innerHeight; row++)
      for (let column = 0; column * square < innerWidth; column++) drawSquare(column, row);
    for (const drop of drops) if (drop.time <= 0) drawFalling(drop);
  }

  // Call it when the theme changes.
  function draw() {
    const style = getComputedStyle(canvas);
    colors = { one: style.backgroundColor, two: style.color, accent: style.borderTopColor };
    paint();
  }

  function resize() {
    const density = Math.min(devicePixelRatio, 2);
    canvas.width = innerWidth * density;
    canvas.height = innerHeight * density;
    context.setTransform(density, 0, 0, density, 0, 0);
    draw();
  }

  function tick(now) {
    const passed = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    for (const drop of drops) drop.time += passed;
    drops = drops.filter(drop => drop.time < rippleTime);
    paint();
    isRunning = drops.length > 0;
    if (isRunning) requestAnimationFrame(tick);
  }

  function addDrop(x, y, power = 1) {
    if (isStill.matches || document.hidden || drops.length >= maxDrops) return;
    drops.push({ x, y, power, time: -fallTime });
    if (isRunning) return;
    isRunning = true;
    lastFrame = performance.now();
    requestAnimationFrame(tick);
  }

  // While a song plays, it drips.
  function setDripping(isDripping) {
    clearInterval(dripping);
    if (isDripping)
      dripping = setInterval(
        () => addDrop(Math.random() * innerWidth, innerHeight * (0.15 + Math.random() * 0.85), 0.8),
        1500,
      );
  }

  addEventListener("resize", resize);
  document.addEventListener("click", event => {
    // Keys also make clicks, but those have no place on the screen.
    if (event.detail === 0 || event.target.closest("a, button, input, summary")) return;
    addDrop(event.clientX, event.clientY);
  });
  resize();
  return { draw, addDrop, setDripping };
})();
