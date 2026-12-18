// 食指往上指、保持不动：播放这一组
let pointFiles = [
  "frame_01.png",
  "frame_02.png",
  "frame_03.png",
  "frame_04.png",
  "frame_05.png",
  "frame_06.png",
  "frame_07.png",
  "frame_08.png",
  "frame_09.png",
  "frame_10.png",
  "frame_11.png",
  "frame_12.png",
  "frame_13.png",
  "frame_14.png",
  "frame_15.png",
  "frame_16.png"
];

// 手指往右滑：播放这一组（还没画，画好后把文件名填进来）
let rightFiles = [];

// 手指往左滑：播放这一组（还没画，画好后把文件名填进来）
let leftFiles = [];

let pointImages = [];
let rightImages = [];
let leftImages = [];

let video;
let handPose;
let detectionStarted = false;
let gameRunning = false;
let swapped = false;

let playingImages = [];
let catPlaying = false;
let catStartTime = 0;
let catFPS = 12;
let cooldownUntil = 0;

// 左右滑
let lastFingerX = null;
let lastFingerTime = 0;

// 往上指并保持不动
let holdStart = null;
let holdX = 0;
let holdY = 0;
let HOLD_TIME = 600; // 保持多久才播放（毫秒）
let holdProgress = 0; // 0~1，画在指尖上的小圆圈

let sImg;
let buddy;

let contacts = [
  { name: "Beach", type: "video", file: "beach.mp4" },
  { name: "Forest", type: "video", file: "forest.mp4" },
  { name: "Moon", type: "photo", file: "moon.png" },
  { name: "Video 1", type: "video", file: "video1.mp4" },
  { name: "Flower", type: "video", file: "flower.mp4" },
  { name: "Fall", type: "video", file: "fall.mp4" }
];
let currentContact = 0;
let contactButtons = [];

let bigX = 10;
let bigY = 10;
let bigW = 780;
let bigH = 580;

let photoSmallW = 320;
let camSmallW = 220;
let smallX = 30;
let smallY = 30;
let smallW = 320;
let smallH = 240;

function setup() {
  let cnv = createCanvas(800, 600);
  let holder = document.getElementById("game-canvas");
  if (holder) {
    cnv.parent(holder);
  }

  makeContactBar(cnv);
  selectContact(0);

  loadFrames(pointFiles, pointImages);
  loadFrames(rightFiles, rightImages);
  loadFrames(leftFiles, leftImages);

  loadImage("S.png", (img) => {
    sImg = img;
    buddy = new FingerBuddy(sImg);
  });

  document.getElementById("start-game").addEventListener("click", startGame);
  document.getElementById("stop-game").addEventListener("click", stopGame);

  noLoop();
}

// 按顺序加载一组图片
function loadFrames(files, target) {
  for (let i = 0; i < files.length; i++) {
    loadImage(files[i], (img) => {
      target[i] = img;
    });
  }
}

async function startGame() {
  let startBtn = document.getElementById("start-game");
  startBtn.disabled = true;
  startBtn.textContent = "Calling…";

  video = createCapture(VIDEO);
  video.size(800, 600);
  video.hide();

  if (!handPose) {
    handPose = await ml5.handPose({ maxHands: 1, flipped: false });
  }

  document.getElementById("game-invitation").hidden = true;
  document.getElementById("game-canvas").hidden = false;
  document.getElementById("stop-game").hidden = false;

  // 视频从头播放一次，播完停在最后一帧
  let c = contacts[currentContact];
  if (c.type === "video" && c.media) {
    c.media.time(0);
    c.media.play();
  }

  startBtn.disabled = false;
  startBtn.textContent = "Call";

  gameRunning = true;
  loop();
}

function stopGame() {
  gameRunning = false;
  noLoop();

  if (handPose && detectionStarted) {
    handPose.detectStop();
  }
  detectionStarted = false;

  if (video) {
    if (video.elt.srcObject) {
      video.elt.srcObject.getTracks().forEach((t) => t.stop());
    }
    video.remove();
    video = null;
  }

  let c = contacts[currentContact];
  if (c.type === "video" && c.media) {
    c.media.pause();
  }

  catPlaying = false;
  if (buddy) {
    buddy.visible = false;
  }

  document.getElementById("game-invitation").hidden = false;
  document.getElementById("game-canvas").hidden = true;
  document.getElementById("stop-game").hidden = true;
}

function draw() {
  if (!gameRunning || !video) {
    return;
  }

  background(20);
  updateSmallWindowSize();

  if (handPose && video.elt.readyState >= 2 && !detectionStarted) {
    handPose.detectStart(video, gotHands);
    detectionStarted = true;
  }

  if (swapped) {
    drawBox("gray", bigX, bigY, bigW, bigH, 30);
    drawBox("camera", smallX, smallY, smallW, smallH, 20);
  } else {
    drawBox("camera", bigX, bigY, bigW, bigH, 30);
    drawBox("gray", smallX, smallY, smallW, smallH, 20);
  }

  if (catPlaying) {
    drawCat();
  }

  if (buddy) {
    buddy.update();
    buddy.show();

    // 往上指的时候，指尖上出现一个慢慢画满的小圆圈
    if (holdProgress > 0 && buddy.visible) {
      push();
      noFill();
      stroke(255, 220, 120);
      strokeWeight(6);
      arc(buddy.x, buddy.y + 30, 60, 60, -HALF_PI, -HALF_PI + TWO_PI * holdProgress);
      pop();
    }
  }
}

// 食指是不是往上指（其他手指弯着）
// 用“指尖离手腕的距离”来判断手指伸直还是弯着，手歪一点也能认出来
function isPointingUp(hand) {
  let k = hand.keypoints;
  let wrist = k[0];

  function straight(tip, pip) {
    return dist(k[tip].x, k[tip].y, wrist.x, wrist.y) >
           dist(k[pip].x, k[pip].y, wrist.x, wrist.y) * 1.1;
  }

  let indexUp = straight(8, 6) && k[8].y < wrist.y;
  let othersDown = !straight(12, 10) && !straight(16, 14) && !straight(20, 18);
  return indexUp && othersDown;
}

function gotHands(hands) {
  if (!video) {
    return;
  }

  // 小动物 S 跟着手指
  if (hands.length > 0 && buddy) {
    let f = hands[0].keypoints[8];
    buddy.setTarget(1 - f.x / video.width, f.y / video.height);
  } else if (buddy) {
    buddy.lost();
  }

  if (hands.length === 0 || catPlaying || millis() < cooldownUntil) {
    lastFingerX = null;
    holdStart = null;
    holdProgress = 0;
    return;
  }

  let finger = hands[0].keypoints[8];
  let fx = 1 - finger.x / video.width;
  let fy = finger.y / video.height;
  let now = millis();

  // ---------- 1. 往上指，保持不动 ----------
  if (isPointingUp(hands[0])) {
    let moved = dist(fx, fy, holdX, holdY);

    if (holdStart === null || moved > 0.08) {
      // 刚开始指，或者手动了：重新计时
      holdStart = now;
      holdX = fx;
      holdY = fy;
    }
    holdProgress = (now - holdStart) / HOLD_TIME;
    if (holdProgress >= 1) {
      startCat(pointImages);
      holdStart = null;
      holdProgress = 0;
      return;
    }
  } else {
    holdStart = null;
    holdProgress = 0;
  }

  // ---------- 2. 左右滑 ----------
  if (lastFingerX === null) {
    lastFingerX = fx;
    lastFingerTime = now;
    return;
  }

  let distance = fx - lastFingerX;
  let passedTime = now - lastFingerTime;

  if (passedTime < 120) {
    return;
  }

  if (distance > 0.15) {
    startCat(rightImages);
    lastFingerX = null;
    return;
  }

  if (distance < -0.15) {
    startCat(leftImages);
    lastFingerX = null;
    return;
  }

  if (passedTime > 400) {
    lastFingerX = fx;
    lastFingerTime = now;
  }
}

function startCat(images) {
  // 只用已经加载好的图片；一张都没有就不播放
  let ready = images.filter((img) => img);
  if (ready.length === 0) {
    return;
  }
  playingImages = ready;
  catStartTime = millis();
  catPlaying = true;
}

function drawCat() {
  let frame = floor((millis() - catStartTime) / 1000 * catFPS);

  if (frame >= playingImages.length) {
    catPlaying = false;
    lastFingerX = null;
    cooldownUntil = millis() + 500;
    return;
  }

  let catW = 720;
  let catH = catW * playingImages[0].height / playingImages[0].width;
  let catX = 40;
  let catY = bigY + bigH - catH - 20;

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.roundRect(bigX, bigY, bigW, bigH, 30);
  drawingContext.clip();
  image(playingImages[frame], catX, catY, catW, catH);
  drawingContext.restore();
}

class FingerBuddy {
  constructor(img) {
    this.img = img;
    this.x = width / 2;
    this.y = height / 2;
    this.tx = 0.5;
    this.ty = 0.5;
    this.visible = false;
    this.lastSeen = 0;

    this.size = 300;
    this.offsetY = -30;
  }

  setTarget(nx, ny) {
    if (!this.visible) {
      let p = this.toScreen(nx, ny);
      this.x = p.x;
      this.y = p.y;
    }
    this.tx = nx;
    this.ty = ny;
    this.visible = true;
    this.lastSeen = millis();
  }

  lost() {
    if (millis() - this.lastSeen > 300) {
      this.visible = false;
    }
  }

  toScreen(nx, ny) {
    let r = this.cameraBox();
    return { x: r.x + nx * r.w, y: r.y + ny * r.h + this.offsetY };
  }

  cameraBox() {
    if (swapped) {
      return { x: smallX, y: smallY, w: smallW, h: smallH, r: 20 };
    }
    return { x: bigX, y: bigY, w: bigW, h: bigH, r: 30 };
  }

  update() {
    if (!this.visible) return;
    let p = this.toScreen(this.tx, this.ty);
    this.x = lerp(this.x, p.x, 0.35);
    this.y = lerp(this.y, p.y, 0.35);
  }

  show() {
    if (!this.visible) return;

    let r = this.cameraBox();
    let s = this.size * (r.w / bigW);
    let h = s * this.img.height / this.img.width;

    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.roundRect(r.x, r.y, r.w, r.h, r.r);
    drawingContext.clip();

    push();
    imageMode(CENTER);
    image(this.img, this.x, this.y + sin(frameCount * 0.15) * 4, s, h);
    pop();

    drawingContext.restore();
  }
}

function makeContactBar(cnv) {
  let bar = createDiv();
  bar.addClass("contact-bar");
  cnv.elt.parentNode.insertBefore(bar.elt, cnv.elt);

  for (let i = 0; i < contacts.length; i++) {
    let btn = createButton(contacts[i].name);
    btn.addClass("contact-tab");
    btn.parent(bar);
    btn.mousePressed(() => selectContact(i));
    contactButtons.push(btn);
  }
}

function selectContact(i) {
  let old = contacts[currentContact];
  if (old.type === "video" && old.media) {
    old.media.pause();
  }

  currentContact = i;
  let c = contacts[i];

  if (c.type === "photo" && !c.media) {
    loadImage(c.file, (img) => {
      c.media = img;
    });
  }

  if (c.type === "video") {
    if (!c.media) {
      c.media = createVideo(c.file);
      c.media.hide();
      c.media.volume(0);
    }
    // 从头播放一次，播完停在最后一帧
    c.media.time(0);
    c.media.play();
  }

  for (let j = 0; j < contactButtons.length; j++) {
    if (j === i) {
      contactButtons[j].addClass("active");
    } else {
      contactButtons[j].removeClass("active");
    }
  }
}

function contactSize(c) {
  let m = c.media;
  if (m && c.type === "video") {
    return { w: m.elt.videoWidth, h: m.elt.videoHeight };
  } else if (m) {
    return { w: m.width, h: m.height };
  }
  return { w: 0, h: 0 };
}

function updateSmallWindowSize() {
  if (swapped) {
    smallW = camSmallW;
    smallH = smallW * 3 / 4;
    return;
  }

  smallW = photoSmallW;
  let size = contactSize(contacts[currentContact]);
  if (size.w && size.h) {
    smallH = constrain(smallW * size.h / size.w, smallW * 0.5, smallW * 1.2);
  } else {
    smallH = smallW * 3 / 4;
  }
}

function drawContact(x, y, w, h) {
  let c = contacts[currentContact];
  let size = contactSize(c);

  if (!size.w || !size.h) {
    fill(230);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(w / 16);
    text("Calling " + c.name + "…", x + w / 2, y + h / 2);
    return;
  }

  let k = max(w / size.w, h / size.h);
  let dw = size.w * k;
  let dh = size.h * k;
  image(c.media, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);

  fill(255);
  stroke(0, 120);
  strokeWeight(3);
  textAlign(LEFT, BOTTOM);
  textSize(max(12, w / 30));
  text(c.name, x + w * 0.04, y + h * 0.96);
}

function drawBox(content, x, y, w, h, r) {
  push();

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.roundRect(x, y, w, h, r);
  drawingContext.clip();

  noStroke();
  fill(60);
  rect(x, y, w, h);

  if (content === "camera" && video && video.elt.readyState >= 2) {
    push();
    translate(x + w, y);
    scale(-1, 1);
    image(video, 0, 0, w, h);
    pop();
  }

  if (content === "gray") {
    drawContact(x, y, w, h);
  }

  drawingContext.restore();

  noFill();
  stroke(200);
  strokeWeight(4);
  rect(x, y, w, h, r);

  pop();
}

function mousePressed() {
  if (
    gameRunning &&
    mouseX > smallX &&
    mouseX < smallX + smallW &&
    mouseY > smallY &&
    mouseY < smallY + smallH
  ) {
    swapped = !swapped;
  }
}
