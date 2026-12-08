// 原动画：向右滑时播放
let rightFiles = [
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
  "frame_16.png",
  "frame_17.png",
  "frame_18.png",
  "frame_19.png",
  "frame_20.png",
  "frame_21.png",
  "frame_22.png",
  "frame_23.png",
  "frame_24.png",
  "frame_25.png",
  "frame_26.png",
  "frame_27.png",
  "frame_28.png"
];

// 新动画：向左滑时播放
let leftFiles = [
  "R1.png",
  "R2.png",
  "R3.png",
  "R4.png",
  "R5.png",
  "R6.png",
  "R7.png",
  "R8.png",
  "R9.png",
  "R10.png",
  "R11.png",
  "R12.png",
  "R13.png",
  "R14.png",
  "R15.png",
  "R16.png",
  "R17.png",
  "R18.png",
  "R19.png",
  "R20.png",
  "R21.png",
  "R22.png",
  "R23.png",
  "R24.png",
  "R25.png",
  "R26.png",
  "R27.png",
  "R28.png"
];

let video;
let handPose;
let detectionStarted = false;

let swapped = false;

// 两组动画图片
let rightImages = [];
let leftImages = [];

// 当前播放的动画
let playingImages = [];
let catPlaying = false;
let catStartTime = 0;
let catFPS = 12;

// 手指移动
let lastFingerX = null;
let lastFingerTime = 0;
let cooldownUntil = 0;

// 大窗口
let bigX = 10;
let bigY = 10;
let bigW = 780;
let bigH = 580;

// 小窗口
let smallX = 30;
let smallY = 30;
let smallW = 240;
let smallH = 180;

async function setup() {
  createCanvas(800, 600);

  video = createCapture(VIDEO);
  video.size(800, 600);
  video.hide();

  loadRightImage();
  loadLeftImage();

  handPose = await ml5.handPose({
    maxHands: 1,
    flipped: false
  });
}

// 加载原动画
function loadRightImage() {
  let fileName = rightFiles[rightImages.length];
  loadImage(fileName, saveRightImage);
}

function saveRightImage(img) {
  rightImages.push(img);

  if (rightImages.length < 28) {
    loadRightImage();
  }
}

// 加载 R 动画
function loadLeftImage() {
  let fileName = leftFiles[leftImages.length];
  loadImage(fileName, saveLeftImage);
}

function saveLeftImage(img) {
  leftImages.push(img);

  if (leftImages.length < 28) {
    loadLeftImage();
  }
}

function draw() {
  background(20);

  // 摄像头和模型准备好后开始识别
  if (
    handPose &&
    video.elt.readyState >= 2 &&
    detectionStarted === false
  ) {
    handPose.detectStart(video, gotHands);
    detectionStarted = true;
  }

  // 大窗口
  if (swapped) {
    drawBox("gray", bigX, bigY, bigW, bigH, 30);
  } else {
    drawBox("camera", bigX, bigY, bigW, bigH, 30);
  }

  // 小窗口
  if (swapped) {
    drawBox("camera", smallX, smallY, smallW, smallH, 20);
  } else {
    drawBox("gray", smallX, smallY, smallW, smallH, 20);
  }

  // 触发后才显示动画
  if (catPlaying) {
    drawCat();
  }
}

// 根据食指移动方向触发动画
function gotHands(hands) {
  if (
    hands.length === 0 ||
    catPlaying ||
    millis() < cooldownUntil
  ) {
    lastFingerX = null;
    return;
  }

  let finger = hands[0].keypoints[8];

  if (!finger) {
    lastFingerX = null;
    return;
  }

  // 与镜像画面中的左右方向保持一致
  let fingerX = 1 - finger.x / video.width;
  let now = millis();

  // 第一次识别到手，记录位置
  if (lastFingerX === null) {
    lastFingerX = fingerX;
    lastFingerTime = now;
    return;
  }

  let distance = fingerX - lastFingerX;
  let passedTime = now - lastFingerTime;

  // 避免细微抖动触发
  if (passedTime < 120) {
    return;
  }

  // 向右移动：播放原动画
  if (distance > 0.15) {
    if (rightImages.length === 28) {
      startCat(rightImages);
    }

    lastFingerX = null;
    return;
  }

  // 向左移动：播放 R 动画
  if (distance < -0.15) {
    if (leftImages.length === 28) {
      startCat(leftImages);
    }

    lastFingerX = null;
    return;
  }

  // 定期更新参考位置
  if (passedTime > 400) {
    lastFingerX = fingerX;
    lastFingerTime = now;
  }
}

// 开始播放选中的动画
function startCat(images) {
  playingImages = images;
  catStartTime = millis();
  catPlaying = true;
}

// 播放一次后隐藏
function drawCat() {
  let elapsed = millis() - catStartTime;
  let frame = floor(elapsed / 1000 * catFPS);

  if (frame >= playingImages.length) {
    catPlaying = false;
    lastFingerX = null;
    cooldownUntil = millis() + 500;
    return;
  }

  // 每一帧使用同一个位置和尺寸
  let catW = 720;
  let catH =
    catW * playingImages[0].height / playingImages[0].width;

  let catX = 40;
  let catY = bigY + bigH - catH - 20;

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.roundRect(bigX, bigY, bigW, bigH, 30);
  drawingContext.clip();

  image(playingImages[frame], catX, catY, catW, catH);

  drawingContext.restore();
}

// 圆角窗口和镜像摄像头
function drawBox(content, x, y, w, h, r) {
  push();

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.roundRect(x, y, w, h, r);
  drawingContext.clip();

  noStroke();
  fill(60);
  rect(x, y, w, h);

  if (content === "camera" && video.elt.readyState >= 2) {
    push();
    translate(x + w, y);
    scale(-1, 1);
    image(video, 0, 0, w, h);
    pop();
  }

  drawingContext.restore();

  noFill();
  stroke(200);
  strokeWeight(4);
  rect(x, y, w, h, r);

  pop();
}

// 点击小窗口交换画面
function mousePressed() {
  if (
    mouseX > smallX &&
    mouseX < smallX + smallW &&
    mouseY > smallY &&
    mouseY < smallY + smallH
  ) {
    swapped = !swapped;
  }
}