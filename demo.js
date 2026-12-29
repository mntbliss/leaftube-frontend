// A small leaftube to click around in. It plays nothing, only the time runs.
{
  const demo = $("#demo");
  const themes = ["light", "coffee", "strawberry", "dark", "black-shores", "ocean"];
  const fonts = ["Outfit", "Manrope", "Hachi Maru Pop", "Itim", "Darumadrop One", "Zen Antique"];
  const handles = [
    "petal-4",
    "petal-2",
    "petal-3",
    "petal-5",
    "petal-8",
    "petal-14",
    "leaves",
    "icon",
    "star-bright",
    "like",
    "theme",
    "theme-dark",
  ];
  const defaultGreeting = "haii {user} (´꒳`)";
  const songs = [
    { title: "rain on big leaves", artist: "moss club", seconds: 134, icon: "leaves", colors: ["#3d5a45", "#b8d49a"] },
    { title: "two sugarcubes", artist: "tea at four", seconds: 158, icon: "petal-4", colors: ["#c9768f", "#ffe3ea"] },
    {
      title: "last tram home",
      artist: "small lights",
      seconds: 201,
      icon: "theme-dark",
      colors: ["#2c3557", "#f0d9a2"],
    },
    { title: "petal arithmetic", artist: "moss club", seconds: 116, icon: "petal-8", colors: ["#6d5aa8", "#e6d8ff"] },
    { title: "warm window", artist: "tea at four", seconds: 172, icon: "theme", colors: ["#b5643c", "#ffe2b0"] },
  ];
  const isMotionReduced = matchMedia("(prefers-reduced-motion: reduce)");
  const state = {
    song: 0,
    time: 41,
    isPlaying: false,
    isRepeating: false,
    isAutoplay: true,
    volume: 0.3,
    liked: new Set([1]),
  };

  const minutes = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
  const press = (button, isPressed) => button.setAttribute("aria-pressed", isPressed);

  function pickOne(host, button) {
    for (const other of host.querySelectorAll("button")) press(other, other === button);
  }

  function paintCover(host, song) {
    host.style.background = song.colors[0];
    host.style.color = song.colors[1];
    host.replaceChildren(icon(song.icon));
  }

  // pages

  function openView(name) {
    demo.classList.add("used");
    for (const page of demo.querySelectorAll("[data-page]")) page.hidden = page.dataset.page !== name;
    for (const button of demo.querySelectorAll("[data-view]")) press(button, button.dataset.view === name);
    $(".d-page").scrollTop = 0;
  }
  for (const button of demo.querySelectorAll("[data-view]")) button.onclick = () => openView(button.dataset.view);

  for (const button of demo.querySelectorAll("[data-tab]"))
    button.onclick = () => {
      demo.classList.add("used");
      pickOne(button.parentElement, button);
      for (const panel of demo.querySelectorAll("[data-panel]"))
        panel.hidden = panel.dataset.panel !== button.dataset.tab;
    };

  // player

  const progress = createWave($("#d-progress"), {
    label: "song position",
    text: value => minutes(value * songs[state.song].seconds),
    onInput: value => {
      state.time = value * songs[state.song].seconds;
      showTime();
    },
  });
  const volumes = ["#d-volume", "#d-settings-volume"].map(host =>
    createWave($(host), { label: "volume", onInput: setVolume }),
  );

  function setVolume(value) {
    state.volume = value;
    for (const wave of volumes) wave.set(value);
    // As in the app, the icon is named after what a click would do.
    setIcon($(".d-volume > svg"), value === 0 ? "unmute" : "mute");
  }

  function showTime() {
    const { seconds } = songs[state.song];
    $("#d-time").textContent = minutes(state.time);
    $("#d-length").textContent = minutes(seconds);
    progress.set(state.time / seconds);
  }

  function showLikes() {
    press($("#d-like"), state.liked.has(state.song));
    const count = state.liked.size;
    $("#d-liked-text").textContent =
      count === 0 ? "empty, press the heart below" : count === 1 ? "1 song" : count + " songs";
  }

  function showSong() {
    const song = songs[state.song];
    for (const host of ["#d-now-cover", "#d-song-cover"]) paintCover($(host), song);
    for (const host of ["#d-now-title", "#d-song-title"]) $(host).textContent = song.title;
    for (const host of ["#d-now-artist", "#d-song-artist"]) $(host).textContent = song.artist;
    [...$("#d-queue").children].forEach((row, index) => press(row, index === state.song));
    showLikes();
    showTime();
  }

  let lastFrame = 0;
  function tick(now) {
    if (!state.isPlaying) return;
    const passed = Math.min(1, (now - lastFrame) / 1000);
    lastFrame = now;
    state.time += passed;
    if (!isMotionReduced.matches) progress.flow(passed);
    if (state.time >= songs[state.song].seconds) finishSong();
    showTime();
    requestAnimationFrame(tick);
  }

  function setPlaying(isPlaying) {
    if (isPlaying && !state.isPlaying) {
      lastFrame = performance.now();
      requestAnimationFrame(tick);
    }
    state.isPlaying = isPlaying;
    chessboard.setDripping(isPlaying);
    const name = isPlaying ? "pause" : "play";
    setIcon($("#d-play svg"), name);
    $("#d-play").title = name;
    $("#d-play").setAttribute("aria-label", name);
  }

  function playSong(index) {
    state.song = (index + songs.length) % songs.length;
    state.time = 0;
    showSong();
    setPlaying(true);
  }

  function finishSong() {
    if (state.isRepeating) state.time = 0;
    else if (state.isAutoplay) {
      state.song = (state.song + 1) % songs.length;
      state.time = 0;
      showSong();
    } else {
      state.time = songs[state.song].seconds;
      setPlaying(false);
    }
  }

  $("#d-play").onclick = () => {
    if (state.time >= songs[state.song].seconds) state.time = 0;
    setPlaying(!state.isPlaying);
  };
  $("#d-next").onclick = () => playSong(state.song + 1);
  $("#d-previous").onclick = () => playSong(state.time > 5 ? state.song : state.song - 1);
  $("#d-now").onclick = () => openView("song");
  $("#d-like").onclick = () => {
    if (!state.liked.delete(state.song)) state.liked.add(state.song);
    showLikes();
  };
  $("#d-repeat").onclick = event => press(event.currentTarget, (state.isRepeating = !state.isRepeating));
  $("#d-autoplay").onclick = event =>
    event.currentTarget.setAttribute("aria-checked", (state.isAutoplay = !state.isAutoplay));
  $("#d-liked").onclick = () => {
    if (state.liked.size > 0) playSong([...state.liked][0]);
  };

  songs.forEach((song, index) => {
    const cover = element("span", "cover");
    paintCover(cover, song);
    const card = element("button", "d-card", cover, element("b", "", song.title), element("small", "", song.artist));
    card.onclick = () => playSong(index);
    $("#d-cards").append(card);

    const small = element("span", "cover");
    paintCover(small, song);
    const row = element(
      "button",
      "",
      small,
      element("span", "", element("b", "", song.title), element("small", "", song.artist)),
      element("small", "", minutes(song.seconds)),
    );
    row.onclick = () => playSong(index);
    $("#d-queue").append(row);
  });

  // settings

  let theme = "dark";
  function showTheme() {
    demo.dataset.theme = theme;
    showPageTheme(theme);
    for (const button of $("#d-themes").children) press(button, button.dataset.theme === theme);
  }

  // The whole page changes with it. Like in the app, the new theme opens as a circle from where you clicked.
  function setTheme(name, button) {
    if (name === theme) return;
    theme = name;
    if (!document.startViewTransition || isMotionReduced.matches) return showTheme();
    const from = button.getBoundingClientRect();
    const x = from.x + from.width / 2,
      y = from.y + from.height / 2;
    const root = document.documentElement;
    root.style.setProperty("--reveal-x", x + "px");
    root.style.setProperty("--reveal-y", y + "px");
    root.style.setProperty(
      "--reveal-size",
      Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px",
    );
    document.startViewTransition(showTheme);
  }

  for (const name of themes) {
    const button = element("button");
    const label = name.replace("-", " ");
    button.dataset.theme = name;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.onclick = () => setTheme(name, button);
    $("#d-themes").append(button);
  }
  for (const button of document.querySelectorAll("[data-pick]"))
    button.onclick = () => setTheme(button.dataset.pick, button);
  $("#d-next-theme").onclick = event =>
    setTheme(themes[(themes.indexOf(theme) + 1) % themes.length], event.currentTarget);

  for (const name of fonts) {
    const button = element("button", "", "leaftube");
    button.style.fontFamily = `"${name}"`;
    button.title = name.toLowerCase();
    button.setAttribute("aria-label", name.toLowerCase());
    button.onclick = () => {
      pickOne($("#d-fonts"), button);
      demo.style.setProperty("--d-font", `"${name}"`);
    };
    press(button, name === fonts[0]);
    $("#d-fonts").append(button);
  }

  for (const name of handles) {
    const button = element("button", "", icon(name));
    button.title =
      { leaves: "leaf", icon: "logo", "star-bright": "star", like: "heart", theme: "sun", "theme-dark": "moon" }[
        name
      ] ?? name.replace("-", " ");
    button.setAttribute("aria-label", button.title);
    button.onclick = () => {
      pickOne($("#d-handles"), button);
      setWaveHandle(name);
    };
    press(button, name === handles[0]);
    $("#d-handles").append(button);
  }

  for (const [name, label, from] of [
    ["speed", "wave speed", 0],
    ["height", "wave height", 0],
    ["count", "how many waves", 0.5],
  ]) {
    const toLook = value => from + value * (2 - from);
    const text = value => Math.round(toLook(value) * 100) + "%";
    const box = element("div");
    const title = element("p", "d-label", label);
    const amount = element("small");
    const host = element("div");
    const wave = createWave(host, {
      label,
      text,
      onInput: value => {
        amount.textContent = text(value);
        setWaveLook(name, toLook(value));
      },
    });
    wave.set((1 - from) / (2 - from));
    amount.textContent = "100%";
    title.append(amount);
    box.append(title, host);
    $("#d-waves").append(box);
  }

  function showGreeting() {
    $("#d-greeting").textContent = ($("#d-greeting-box").value.trim() || defaultGreeting).replaceAll("{user}", "you");
  }
  $("#d-greeting-box").value = defaultGreeting;
  $("#d-greeting-box").oninput = showGreeting;

  showGreeting();
  showTheme();
  setVolume(state.volume);
  showSong();
}
