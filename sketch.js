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

// 游戏有没有在运行（点“Call”之后才开始）
let gameRunning = false;

// 两组动画图片
let rightImages = [];
let leftImages = [];

// 两组图片是不是都加载完了（缺几张也没关系，有多少用多少）
let rightReady = false;
let leftReady = false;

// 当前播放的动画
let playingImages = [];
let catPlaying = false;
let catStartTime = 0;
let catFPS = 12;

// 手指移动（用来判断左右滑）
let lastFingerX = null;
let lastFingerTime = 0;
let cooldownUntil = 0;

// 跟着手指的小动物 S
let sImg;
let buddy;

// ================= 通话对象（改这里） =================
// type 写 "photo"（照片）或 "video"（视频）
// file 是文件名，文件要和 index.html 放在同一层
// 想加新的对象：在这里多写一行（除了最后一行，每行末尾都要有逗号）
let contacts = [
  { name: "Lock in", type: "photo", file: "lockin.png" },
  { name: "Health", type: "photo", file: "health.png" },
  { name: "Hello", type: "video", file: "hello.mp4" },
  { name: "Beach", type: "video", file: "beach.mp4" },
  { name: "Forest", type: "video", file: "forest.mp4" },
  { name: "Moon", type: "photo", file: "moon.png" }
];
let currentContact = 0;
let contactButtons = [];

// 大窗口
let bigX = 10;
let bigY = 10;
let bigW = 780;
let bigH = 580;

// 小窗口
// 高度会自动跟着照片/视频的比例变，这样四周就不会有空白框
let photoSmallW = 320; // 照片/视频在左上角时，小窗口的宽度
let camSmallW = 220;   // 我自己（摄像头）在左上角时，小窗口的宽度（想更小就改小）

let smallX = 30;
let smallY = 30;
let smallW = 320;   // 会自动变成上面两个数字之一，不用改
let smallH = 240;

function setup() {
  let cnv = createCanvas(800, 600);

  // 把画布放进网页的 #game-canvas 里
  let holder = document.getElementById("game-canvas");
  if (holder) {
    cnv.parent(holder);
  }

  // 在画布上面做一排“通话对象”
  makeContactBar(cnv);
  selectContact(0);

  // 先在后台加载图片（不需要摄像头）
  loadFrames(rightFiles, rightImages, () => { rightReady = true; });
  loadFrames(leftFiles, leftImages, () => { leftReady = true; });
  loadImage("S.png", (img) => {
    sImg = img;
    buddy = new FingerBuddy(sImg);
  });

  // 连接网页上的两个按钮
  let startBtn = document.getElementById("start-game");
  let stopBtn = document.getElementById("stop-game");
  if (startBtn) {
    startBtn.addEventListener("click", startGame);
  }
  if (stopBtn) {
    stopBtn.addEventListener("click", stopGame);
  }

  // 没点按钮之前先不运行
  noLoop();
}

// ================= 点“Call” =================
async function startGame() {
  let startBtn = document.getElementById("start-game");
  let errorText = document.getElementById("game-error");

  startBtn.disabled = true;
  startBtn.textContent = "Calling…";
  errorText.hidden = true;
  stopCamera(); // 先把上一次可能没关干净的摄像头关掉

  try {
    // 先问浏览器要摄像头权限，失败会直接跳到 catch
    let test = await navigator.mediaDevices.getUserMedia({ video: true });
    test.getTracks().forEach((t) => t.stop());

    // 打开摄像头
    video = createCapture(VIDEO);
    video.size(800, 600);
    video.hide();

    // 加载手部识别（只加载一次）
    if (!handPose) {
      handPose = await ml5.handPose({
        maxHands: 1,
        flipped: false
      });
    }

    // 显示游戏，隐藏邀请
    document.getElementById("game-invitation").hidden = true;
    document.getElementById("game-canvas").hidden = false;
    document.getElementById("stop-game").hidden = false;

    // 如果当前通话对象是视频，继续播放
    let c = contacts[currentContact];
    if (c.type === "video" && c.media) {
      playContactVideo(c);
    }

    gameRunning = true;
    loop();
  } catch (err) {
    console.error(err);
    errorText.textContent = cameraErrorText(err);
    errorText.hidden = false;
    stopCamera();
  }

  startBtn.disabled = false;
  startBtn.textContent = "Call";
}

// 把错误变成看得懂的提示
function cameraErrorText(err) {
  let name = err && err.name;

  if (name === "NotAllowedError") {
    return "Camera access was blocked. Click the icon on the left side of the address bar, allow the camera, then refresh the page.";
  }
  if (name === "NotReadableError" || name === "AbortError") {
    return "Your camera is being used somewhere else (another tab, FaceTime, Zoom, Photo Booth…). Close it and try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera was found. Please check that your camera is connected.";
  }
  if (typeof ml5 === "undefined") {
    return "Hand tracking (ml5.min.js) didn't load. Check that the file is there, then refresh the page.";
  }
  return "Something went wrong: " + (err && err.message ? err.message : err);
}

// ================= 点“End the call” =================
function stopGame() {
  gameRunning = false;
  noLoop();
  stopCamera();

  // 停掉正在播放的通话视频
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

// 关掉摄像头和手部识别
function stopCamera() {
  if (handPose && detectionStarted) {
    handPose.detectStop();
  }
  detectionStarted = false;
  lastFingerX = null;

  if (video) {
    if (video.elt.srcObject) {
      video.elt.srcObject.getTracks().forEach((t) => t.stop());
    }
    video.remove();
    video = null;
  }
}

// 加载一组动画图片
// 每张图片单独加载：就算中间缺了某几张，其他的照样能用，不会卡住
function loadFrames(files, target, whenDone) {
  let results = new Array(files.length);
  let finished = 0;

  function oneFinished() {
    finished++;
    if (finished === files.length) {
      // 按顺序放进去，跳过缺的那几张
      for (let img of results) {
        if (img) {
          target.push(img);
        }
      }
      whenDone();
    }
  }

  files.forEach((fileName, i) => {
    loadImage(
      fileName,
      (img) => {
        results[i] = img;
        oneFinished();
      },
      () => {
        // 找不到这张图：在控制台提示一下，然后继续
        console.warn("Missing animation frame: " + fileName);
        oneFinished();
      }
    );
  });
}

function draw() {
  // 还没点“Call”就什么都不画
  if (!gameRunning || !video) {
    return;
  }

  background(20);

  // 小窗口的高度跟着内容的比例走
  updateSmallWindowSize();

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

  // 触发后才显示猫咪动画
  if (catPlaying) {
    drawCat();
  }

  // 小动物 S 跟着手指（画在最上面）
  if (buddy) {
    buddy.update();
    buddy.show();
  }
}

// 每次识别到手都会调用
function gotHands(hands) {
  if (!video) {
    return;
  }

  // ---------- 1. 小动物 S：不管猫咪在不在播放，都一直跟着手指 ----------
  if (hands.length > 0 && hands[0].keypoints[8] && buddy) {
    let f = hands[0].keypoints[8];
    // 0~1 之间的位置，左右镜像，和画面一致
    buddy.setTarget(1 - f.x / video.width, f.y / video.height);
  } else if (buddy) {
    buddy.lost();
  }

  // ---------- 2. 猫咪：左右滑触发 ----------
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
    if (rightReady && rightImages.length > 0) {
      startCat(rightImages);
    }

    lastFingerX = null;
    return;
  }

  // 向左移动：播放 R 动画
  if (distance < -0.15) {
    if (leftReady && leftImages.length > 0) {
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

// ================= 跟着手指的小动物 =================
class FingerBuddy {
  constructor(img) {
    this.img = img;
    this.x = width / 2;    // 现在画在哪里
    this.y = height / 2;
    this.tx = 0.5;         // 手指的位置（0~1）
    this.ty = 0.5;
    this.visible = false;
    this.lastSeen = 0;

    // ↓ 想调大小、位置就改这三个数字
    this.size = 300;       // 图片宽度（S.png 四周空白很多，所以设大一点）
    this.offsetX = 0;      // 往右偏移（负数往左）
    this.offsetY = -30;    // 往上偏移一点，显示在指尖前面
  }

  // 收到新的手指位置
  setTarget(nx, ny) {
    // 第一次出现时直接跳过去，不要从中间飞过来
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

  // 手不见了
  lost() {
    // 等 0.3 秒再消失，防止一闪一闪
    if (millis() - this.lastSeen > 300) {
      this.visible = false;
    }
  }

  // 摄像头在哪个窗口，就把手指位置换算到那个窗口里
  toScreen(nx, ny) {
    let r = this.cameraBox();
    return {
      x: r.x + nx * r.w + this.offsetX,
      y: r.y + ny * r.h + this.offsetY
    };
  }

  cameraBox() {
    if (swapped) {
      return { x: smallX, y: smallY, w: smallW, h: smallH, r: 20 };
    }
    return { x: bigX, y: bigY, w: bigW, h: bigH, r: 30 };
  }

  // 平滑地跟过去
  update() {
    if (!this.visible) return;
    let p = this.toScreen(this.tx, this.ty);
    this.x = lerp(this.x, p.x, 0.35); // 数字越大跟得越紧
    this.y = lerp(this.y, p.y, 0.35);
  }

  show() {
    if (!this.visible) return;

    let r = this.cameraBox();
    // 摄像头在小窗口时，小动物也按比例缩小
    let s = this.size * (r.w / bigW);
    let h = s * this.img.height / this.img.width;

    // 只在摄像头窗口里显示
    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.roundRect(r.x, r.y, r.w, r.h, r.r);
    drawingContext.clip();

    push();
    imageMode(CENTER);
    // 轻轻上下浮动，看起来是活的
    let bob = sin(frameCount * 0.15) * 4;
    image(this.img, this.x, this.y + bob, s, h);
    pop();

    drawingContext.restore();
  }
}

// ================= 通话对象 bar =================
// 画布上面一排小小的文字按钮
function makeContactBar(cnv) {
  let bar = createDiv();
  bar.addClass("contact-bar");

  // 放在画布的上面
  cnv.elt.parentNode.insertBefore(bar.elt, cnv.elt);

  for (let i = 0; i < contacts.length; i++) {
    let btn = createButton(contacts[i].name);
    btn.addClass("contact-tab");
    btn.parent(bar);
    btn.mousePressed(() => selectContact(i));

    contactButtons.push(btn);
  }
}

// 切换通话对象
function selectContact(i) {
  // 先停掉上一个视频
  let old = contacts[currentContact];
  if (old.type === "video" && old.media) {
    old.media.pause();
  }

  currentContact = i;
  let c = contacts[i];

  if (c.type === "photo") {
    // 照片只在第一次点的时候加载
    if (!c.media) {
      loadImage(c.file, (img) => {
        c.media = img;
      });
    }
  } else {
    // 视频：只创建一次
    if (!c.media) {
      c.media = createVideo(c.file);
      c.media.hide();                         // 不显示网页自带的视频框

      let v = c.media.elt;
      v.controls = false;                     // 没有播放/暂停/音量按钮
      v.loop = true;                          // 无限循环
      v.playsInline = true;                   // 手机上不会自动全屏
      v.disablePictureInPicture = true;       // 不能画中画
      v.setAttribute("controlsList", "nodownload nofullscreen noremoteplayback");
    }
    playContactVideo(c);
  }

  // 被选中的按钮高亮
  for (let j = 0; j < contactButtons.length; j++) {
    if (j === i) {
      contactButtons[j].addClass("active");
    } else {
      contactButtons[j].removeClass("active");
    }
  }
}

// 播放通话视频（从头开始，一直循环）
function playContactVideo(c) {
  let v = c.media.elt;
  v.currentTime = 0;
  v.play().catch(() => {
    // 浏览器不让带声音自动播放时，就静音播放
    v.muted = true;
    v.play().catch(() => {});
  });
}

// 拿到当前通话对象（照片或视频）的原始宽高，还没加载好就是 0
function contactSize(c) {
  let m = c.media;
  if (m && c.type === "video") {
    return { w: m.elt.videoWidth, h: m.elt.videoHeight };
  } else if (m) {
    return { w: m.width, h: m.height };
  }
  return { w: 0, h: 0 };
}

// 决定左上角小窗口的大小
function updateSmallWindowSize() {
  let size = contactSize(contacts[currentContact]);

  if (!swapped) {
    // 照片在小窗口：跟着照片的比例（太扁或太高时限制一下）
    smallW = photoSmallW;
    if (size.w && size.h) {
      smallH = constrain(smallW * size.h / size.w, smallW * 0.5, smallW * 1.2);
    } else {
      smallH = smallW * 3 / 4;
    }
  } else {
    // 我自己在小窗口：小一点，保持 4:3
    smallW = camSmallW;
    smallH = smallW * 3 / 4;
  }
}

// 在窗口里画当前的通话对象（铺满窗口，没有空白框）
function drawContact(x, y, w, h) {
  let c = contacts[currentContact];
  let m = c.media;

  let size = contactSize(c);
  let mw = size.w;
  let mh = size.h;

  // 视频文件找不到或者格式不支持
  if (c.type === "video" && m && (m.elt.networkState === 3 || m.elt.error)) {
    fill(230);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(w / 20);
    text(
      "Can't play " + c.name + "\nCheck the file name " + c.file + "\nand format (use .mp4)",
      x + w / 2,
      y + h / 2
    );
    return;
  }

  // 还没加载好
  if (!m || !mw || !mh) {
    fill(230);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(w / 16);
    text("Calling " + c.name + "…", x + w / 2, y + h / 2);
    return;
  }

  // 等比例铺满整个窗口（小窗口形状已经和图片一样，所以基本不会裁到）
  let k = max(w / mw, h / mh);
  let dw = mw * k;
  let dh = mh * k;
  image(m, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);

  // 左下角显示名字
  fill(255);
  stroke(0, 120);
  strokeWeight(3);
  textAlign(LEFT, BOTTOM);
  textSize(max(12, w / 30));
  text(c.name, x + w * 0.04, y + h - h * 0.04);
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

  if (content === "camera" && video && video.elt.readyState >= 2) {
    push();
    translate(x + w, y);
    scale(-1, 1);
    image(video, 0, 0, w, h);
    pop();
  }

  // 另一边：显示当前的通话对象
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

// 点击小窗口交换画面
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