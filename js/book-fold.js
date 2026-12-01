// 한 장을 접는 동안만 표시 레이어와 Peel 클립을 소유한다.
// 입력은 앞뒤 면, 진행 방향과 0~1 진행률. dispose에서 DOM 자원을 정리한다.
function createBookFold(stage, current, upcoming, direction, singleView, fromTop, createLeaf) {
  const forward = direction > 0;
  const scene = document.createElement("div");
  scene.className = "fold-scene";
  scene.setAttribute("aria-hidden", "true");
  const paper = document.createElement("div");
  paper.className = forward ? "fold-paper peel" : "fold-paper peel reverse";
  paper.classList.toggle("from-top", fromTop);
  paper.style.left = !singleView && forward ? "50%" : "0";
  const face = forward ? current.at(-1) : current[0];
  const back = forward ? upcoming[0] : upcoming.at(-1);
  const underneath = forward ? upcoming.at(-1) : upcoming[0];

  const nearBinding = forward ? "binding-left" : "binding-right";
  const farBinding = forward ? "binding-right" : "binding-left";

  if (!singleView && current.length === 2) {
    const resting = createLeaf(forward ? current[0] : current[1]);
    resting.classList.add(farBinding);
    resting.style.left = forward ? "0" : "50%";
    scene.append(resting);
  }
  function layer(name, number, binding) {
    const element = document.createElement("div");
    element.className = "peel-" + name;
    if (number !== null) {
      const leaf = createLeaf(number);
      if (!singleView && binding) leaf.classList.add(binding);
      element.append(leaf);
    }
    paper.append(element);
  }
  layer("top", face, nearBinding);
  layer("back", singleView ? null : back, farBinding);
  layer("bottom", singleView || upcoming.length === 2 ? underneath : null, nearBinding);
  scene.append(paper);
  stage.append(scene);
  stage.classList.add("folding");
  const peel = new Peel(paper, { mode: "book" });
  // Book mode keeps fold shadows at full strength. Let them grow with the exposed fold.
  peel.setOption("backShadowDistribute", true);
  peel.setOption("bottomShadowDistribute", true);
  const width = paper.offsetWidth;
  const height = paper.offsetHeight;
  // 표지가 열리고 닫힐 때 가운데 놓인 단면과 펼침면의 책등 위치를 연결한다.
  const shiftFrom = !singleView && current.length === 1 ? -direction * 25 : 0;
  const shiftTo = !singleView && upcoming.length === 1 ? direction * 25 : 0;
  return {
    // 표지 위치가 이동하는 동안에도 화면 기준 모서리 이동량을 맞춘다.
    travel: 2 * width - direction * (shiftTo - shiftFrom) * stage.clientWidth / 100,
    draw(progress, lift) {
      const bend = Math.sin(Math.PI * progress);
      const binding = current.length === 1 ? progress : upcoming.length === 1 ? 1 - progress : 1;
      scene.style.setProperty("--binding-opacity", binding);
      // 접힘 자체의 그림자는 종이가 평평해지는 시작과 끝에서 사라진다.
      scene.style.setProperty("--fold-shadow-opacity", Math.max(bend, Math.min(1, Math.abs(lift) / height)));
      scene.style.transform = `translateX(${shiftFrom + (shiftTo - shiftFrom) * progress}%)`;
      peel.setPeelPosition(width * (1 - 2 * progress), height - lift);
    },
    dispose() {
      // Peel 1.x puts clip paths in shared SVG defs outside the detached scene.
      for (const clip of [peel.topClip, peel.backClip]) clip.shape.parentNode.remove();
      scene.remove();
      stage.classList.remove("folding");
    }
  };
}
