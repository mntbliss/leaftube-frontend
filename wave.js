// The wavy slider from the app. With a label it is a real slider, without one it only shows a value from 0 to 1.
const waveHandles = new Set();
const waves = new Set();
// At 1, the wave the app comes with (UI/Helpers/WaveBarRenderer.cs).
const waveLook = { speed: 1, height: 1, count: 1 };

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.append(document.createElementNS(svg.namespaceURI, "use"));
  setIcon(svg, name);
  return svg;
}

function setIcon(svg, name) {
  svg.firstElementChild.setAttribute("href", "#i-" + name);
}

// Every wave has the same handle.
function setWaveHandle(name) {
  for (const handle of waveHandles) setIcon(handle, name);
}

function setWaveLook(name, value) {
  waveLook[name] = value;
  for (const wave of waves) wave.draw();
}

function createWave(host, { label = "", text = value => Math.round(value * 100) + "%", onInput = () => {} } = {}) {
  const height = 26;
  const line = () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.append(document.createElementNS(svg.namespaceURI, "path"));
    return svg;
  };
  const rest = line();
  const played = line();
  const clip = document.createElement("span");
  const handle = icon("petal-4");
  const input = document.createElement("input");
  host.classList.add("wave");
  clip.className = "wave-played";
  clip.append(played);
  handle.classList.add("wave-handle");
  waveHandles.add(handle);
  if (label) {
    Object.assign(input, { type: "range", min: 0, max: 1, step: "any" });
    input.setAttribute("aria-label", label);
    input.addEventListener("input", () => {
      set(+input.value);
      onInput(value);
    });
    // Without steps the arrow keys would do nothing useful.
    input.addEventListener("keydown", event => {
      const step = { ArrowLeft: -0.05, ArrowDown: -0.05, ArrowRight: 0.05, ArrowUp: 0.05 }[event.key];
      if (!step) return;
      event.preventDefault();
      set(value + step);
      onInput(value);
    });
    host.append(input);
  }
  host.append(rest, clip, handle);

  let width = 0,
    value = 0,
    phase = 0;
  const y = x => {
    const angle = (x / 27) * waveLook.count;
    return height / 2 + (Math.sin(angle + phase) * 3.4 + Math.sin(angle * 2 - phase * 0.7) * 1.1) * waveLook.height;
  };

  function place() {
    const x = value * width;
    clip.style.width = x + "px";
    handle.style.transform = `translate(${x - 9}px, ${y(x) - 9}px)`;
  }

  function draw() {
    let path = "";
    for (let x = 0; x <= width; x += 5) path += (x ? "L" : "M") + x + " " + y(x).toFixed(2);
    for (const svg of [rest, played]) {
      svg.setAttribute("width", width);
      svg.setAttribute("height", height);
      svg.firstChild.setAttribute("d", path);
    }
    place();
  }

  function set(next) {
    value = Math.min(1, Math.max(0, next));
    if (label) {
      input.value = value;
      input.setAttribute("aria-valuetext", text(value));
    }
    place();
  }

  new ResizeObserver(() => {
    width = host.clientWidth;
    draw();
  }).observe(host);
  set(0);
  const wave = {
    set,
    draw,
    flow(seconds) {
      phase -= 1.6 * waveLook.speed * seconds;
      draw();
    },
  };
  waves.add(wave);
  return wave;
}
