// 책자 뷰어: 주소 이동 없이 선택한 언어와 논리 쪽 번호를 유지한다.
// 입력은 언어 버튼, 방향키, 포인터와 화면 폭이다. 출력은 현재 펼침면과 원본 링크다.
// 페이지 로드부터 종료까지 DOM과 브라우저 애니메이션을 사용한다.
(() => {
  const stage = document.querySelector(".book-stage");
  const book = stage.querySelector(".book");
  const previous = document.querySelector("#previous");
  const next = document.querySelector("#next");
  const languages = [...document.querySelectorAll(".languages button")];
  const position = document.querySelector("#position");
  const original = document.querySelector(".original");
  const compact = matchMedia("(max-width: 700px)");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const totalPages = 16;
  const dragSlop = 6;
  const commitProgress = 0.25;
  const compactTouchDragScale = 2;
  const supportedLanguages = new Map(languages.map(button => [button.lang, button]));
  const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
  const preferredLanguage = preferences
    .map(locale => supportedLanguages.get(locale?.toLowerCase().split("-")[0]))
    .find(Boolean);
  let language = preferredLanguage ?? supportedLanguages.get("en");
  let page = 1;
  let drag = null;
  let active = null;
  let frame = 0;

  // 표지는 단면이고, 안쪽 PDF 한 장에는 왼쪽 짝수 쪽과 오른쪽 홀수 쪽이 들어 있다.
  function visiblePages(number = page) {
    if (compact.matches || number === 1 || number === totalPages) return [number];
    const left = number - number % 2;
    return [left, left + 1];
  }

  function createLeaf(number) {
    const cover = number === 1 || number === totalPages;
    const sheet = Math.floor(number / 2) + 1;
    const leaf = document.createElement("div");
    leaf.className = "leaf";
    if (!cover) leaf.classList.add("half", number % 2 ? "right" : "left");
    const img = new Image();
    img.src = `../media/leaflets/book/${language.lang}/sheet-${sheet}.svg`;
    img.alt = `${language.textContent} 책자 ${number}쪽`;
    img.draggable = false;
    leaf.append(img);
    return leaf;
  }

  function render() {
    clearTurn();
    const pages = visiblePages();
    const leaves = pages.map(createLeaf);
    if (leaves.length === 2) {
      leaves[0].classList.add("binding-right");
      leaves[1].classList.add("binding-left");
    }
    book.replaceChildren(...leaves);
    book.classList.toggle("single", pages.length === 1);
    position.textContent = `${pages.join("–")} / ${totalPages}`;
    previous.disabled = pages[0] === 1;
    next.disabled = pages.at(-1) === totalPages;
    original.href = language.dataset.pdf;
    languages.forEach(button => button.setAttribute("aria-pressed", String(button === language)));
  }

  function clearTurn() {
    cancelAnimationFrame(frame);
    active?.fold?.dispose();
    active = null;
    drag = null;
  }

  function begin(direction, fromTop = false, dragScale = 1) {
    const pages = visiblePages();
    const target = direction > 0 ? pages.at(-1) + 1 : pages[0] - 1;
    if (target < 1 || target > totalPages || active) return false;
    const fold = !reducedMotion.matches && window.Peel?.supported
      ? createBookFold(stage, pages, visiblePages(target), direction, compact.matches, fromTop, createLeaf)
      : null;
    const travel = (fold?.travel ?? 2 * book.firstElementChild.clientWidth) / dragScale;
    active = { target, direction, fold, travel, progress: 0, lift: 0 };
    fold?.draw(0, 0);
    return true;
  }

  function settle(commit, releaseSpeed = 0, fromPointer = false) {
    const turn = active;
    const start = performance.now();
    const from = turn.progress;
    const end = commit ? 1 : 0;
    const distance = Math.abs(end - from);
    const glideTime = releaseSpeed > 0
      ? 3 * distance * turn.travel / releaseSpeed
      : 480 * distance;
    const duration = turn.fold ? Math.max(100, Math.min(480, glideTime)) : 0;
    function tick(now) {
      if (active !== turn) return;
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = 1 - (1 - t) ** 3;
      const progress = from + (end - from) * eased;
      const lift = fromPointer
        ? turn.lift * (1 - eased)
        : stage.clientHeight * 0.18 * Math.sin(Math.PI * progress);
      turn.fold?.draw(progress, lift);
      if (t < 1) frame = requestAnimationFrame(tick);
      else {
        if (commit) page = turn.target;
        render();
      }
    }
    tick(start);
  }

  function turn(direction) {
    if (begin(direction)) settle(true);
  }

  languages.forEach(button => button.addEventListener("click", () => {
    language = button;
    render();
  }));
  previous.addEventListener("click", () => turn(-1));
  next.addEventListener("click", () => turn(1));
  stage.addEventListener("keydown", event => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    turn(event.key === "ArrowRight" ? 1 : -1);
  });
  stage.addEventListener("pointerdown", event => {
    if (!event.isPrimary) { clearTurn(); return; }
    if (active || event.button !== 0 || !book.contains(event.target)) return;
    const bounds = book.getBoundingClientRect();
    const xRatio = (event.clientX - bounds.left) / bounds.width;
    const yRatio = (event.clientY - bounds.top) / bounds.height;
    const corner = (xRatio <= 0.18 || xRatio >= 0.82) && (yRatio <= 0.2 || yRatio >= 0.8);
    drag = {
      x: event.clientX, y: event.clientY, id: event.pointerId,
      fromTop: yRatio < 0.5, cornerDirection: corner ? (xRatio < 0.5 ? -1 : 1) : 0,
      lastX: event.clientX, time: event.timeStamp, speed: 0
    };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < dragSlop) return;
      const sideways = Math.abs(dx) >= Math.abs(dy);
      const direction = sideways ? (dx < 0 ? 1 : -1) : drag.cornerDirection;
      if (!direction) { drag = null; return; }
      // Fit a full turn into one page width on compact touch screens.
      const dragScale = compact.matches && event.pointerType === "touch" ? compactTouchDragScale : 1;
      if (!begin(direction, drag.fromTop, dragScale)) return;
    }
    active.progress = Math.max(0, Math.min(1, -dx * active.direction / active.travel));
    active.lift = Math.max(0, Math.min(stage.clientHeight, drag.fromTop ? dy : -dy));
    const elapsed = event.timeStamp - drag.time;
    if (elapsed > 0) drag.speed = -(event.clientX - drag.lastX) * active.direction / elapsed;
    drag.lastX = event.clientX;
    drag.time = event.timeStamp;
    active.fold?.draw(active.progress, active.lift);
  });
  stage.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const speed = event.timeStamp - drag.time < 85 ? drag.speed : 0;
    drag = null;
    if (!active) return;
    const commit = active.progress >= commitProgress;
    settle(commit, Math.max(0, commit ? speed : -speed), true);
  });
  stage.addEventListener("lostpointercapture", event => {
    if (drag?.id === event.pointerId) clearTurn();
  });
  window.addEventListener("resize", clearTurn);
  compact.addEventListener("change", render);
  render();
})();
