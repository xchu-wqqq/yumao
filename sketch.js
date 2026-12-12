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

let gameRunning = false;

let rightImages = [];
let leftImages = [];

let rightReady = false;
let leftReady = false;

let playingImages = [];
let catPlaying = false;
let catStartTime = 0;
let catFPS = 12;

let lastFingerX = null;
let lastFingerTime = 0;
let cooldownUntil = 0;

let sImg;
let buddy;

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

  loadFrames(rightFiles, rightImages, () => { rightReady = true; });
  loadFrames(leftFiles, leftImages, () => { leftReady = true; });
  loadImage("S.png", (img) => {
    sImg = img;
    buddy = new FingerBuddy(sImg);
  });

  let startBtn = document.getElementById("start-game");
  let stopBtn = document.getElementById("stop-game");
  if (startBtn) {
    startBtn.addEventListener("click", startGame);
  }
  if (stopBtn) {
    stopBtn.addEventListener("click", stopGame);
  }

  noLoop();
}

async function startGame() {
  let startBtn = document.getElementById("start-game");
  let errorText = document.getElementById("game-error");

  startBtn.disabled = true;
  startBtn.textContent = "Calling…";
  errorText.hidden = true;
  stopCamera();

  try {
    let test = await navigator.mediaDevices.getUserMedia({ video: true });
    test.getTracks().forEach((t) => t.stop());

    video = createCapture(VIDEO);
    video.size(800, 600);
    video.hide();

    if (!handPose) {
      handPose = await ml5.handPose({
        maxHands: 1,
        flipped: false
      });
    }

    document.getElementById("game-invitation").hidden = true;
    document.getElementById("game-canvas").hidden = false;
    document.getElementById("stop-game").hidden = false;

    let c = contacts[currentContact];
    if (c.type === "video" && c.media) {
      playContactVideo(c);
    }

    gameRunning = true;
    loop();
  } catch (err) {
    console.error(err);
    stopCamera();
  }

  startBtn.disabled = false;
  startBtn.textContent = "Call";
}

function stopGame() {
  gameRunning = false;
  noLoop();
  stopCamera();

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

function loadFrames(files, target, whenDone) {
  let results = new Array(files.length);
  let finished = 0;

  function oneFinished() {
    finished++;
    if (finished === files.length) {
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
        console.warn("Missing animation frame: " + fileName);
        oneFinished();
      }
    );
  });
}

function draw() {
  if (!gameRunning || !video) {
    return;
  }

  background(20);

  updateSmallWindowSize();

  if (
    handPose &&
    video.elt.readyState >= 2 &&
    detectionStarted === false
  ) {
    handPose.detectStart(video, gotHands);
    detectionStarted = true;
  }

  if (swapped) {
    drawBox("gray", bigX, bigY, bigW, bigH, 30);
  } else {
    drawBox("camera", bigX, bigY, bigW, bigH, 30);
  }

  if (swapped) {
    drawBox("camera", smallX, smallY, smallW, smallH, 20);
  } else {
    drawBox("gray", smallX, smallY, smallW, smallH, 20);
  }

  if (catPlaying) {
    drawCat();
  }

  if (buddy) {
    buddy.update();
    buddy.show();
  }
}

function gotHands(hands) {
  if (!video) {
    return;
  }

  if (hands.length > 0 && hands[0].keypoints[8] && buddy) {
    let f = hands[0].keypoints[8];
    buddy.setTarget(1 - f.x / video.width, f.y / video.height);
  } else if (buddy) {
    buddy.lost();
  }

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

  let fingerX = 1 - finger.x / video.width;
  let now = millis();

  if (lastFingerX === null) {
    lastFingerX = fingerX;
    lastFingerTime = now;
    return;
  }

  let distance = fingerX - lastFingerX;
  let passedTime = now - lastFingerTime;

  if (passedTime < 120) {
    return;
  }

  if (distance > 0.15) {
    if (rightReady && rightImages.length > 0) {
      startCat(rightImages);
    }

    lastFingerX = null;
    return;
  }

  if (distance < -0.15) {
    if (leftReady && leftImages.length > 0) {
      startCat(leftImages);
    }

    lastFingerX = null;
    return;
  }

  if (passedTime > 400) {
    lastFingerX = fingerX;
    lastFingerTime = now;
  }
}

function startCat(images) {
  playingImages = images;
  catStartTime = millis();
  catPlaying = true;
}

function drawCat() {
  let elapsed = millis() - catStartTime;
  let frame = floor(elapsed / 1000 * catFPS);

  if (frame >= playingImages.length) {
    catPlaying = false;
    lastFingerX = null;
    cooldownUntil = millis() + 500;
    return;
  }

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
    this.offsetX = 0;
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
    let bob = sin(frameCount * 0.15) * 4;
    image(this.img, this.x, this.y + bob, s, h);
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

  if (c.type === "photo") {
    if (!c.media) {
      loadImage(c.file, (img) => {
        c.media = img;
      });
    }
  } else {
    if (!c.media) {
      c.media = createVideo(c.file);
      c.media.hide();

      let v = c.media.elt;
      v.controls = false;
      v.loop = true;
      v.playsInline = true;
      v.disablePictureInPicture = true;
      v.setAttribute("controlsList", "nodownload nofullscreen noremoteplayback");
    }
    playContactVideo(c);
  }

  for (let j = 0; j < contactButtons.length; j++) {
    if (j === i) {
      contactButtons[j].addClass("active");
    } else {
      contactButtons[j].removeClass("active");
    }
  }
}

function playContactVideo(c) {
  let v = c.media.elt;
  v.currentTime = 0;
  v.play().catch(() => {
    v.muted = true;
    v.play().catch(() => {});
  });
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
  let size = contactSize(contacts[currentContact]);

  if (!swapped) {
    smallW = photoSmallW;
    if (size.w && size.h) {
      smallH = constrain(smallW * size.h / size.w, smallW * 0.5, smallW * 1.2);
    } else {
      smallH = smallW * 3 / 4;
    }
  } else {
    smallW = camSmallW;
    smallH = smallW * 3 / 4;
  }
}

function drawContact(x, y, w, h) {
  let c = contacts[currentContact];
  let m = c.media;

  let size = contactSize(c);
  let mw = size.w;
  let mh = size.h;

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

  if (!m || !mw || !mh) {
    fill(230);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(w / 16);
    text("Calling " + c.name + "…", x + w / 2, y + h / 2);
    return;
  }

  let k = max(w / mw, h / mh);
  let dw = mw * k;
  let dh = mh * k;
  image(m, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);

  fill(255);
  stroke(0, 120);
  strokeWeight(3);
  textAlign(LEFT, BOTTOM);
  textSize(max(12, w / 30));
  text(c.name, x + w * 0.04, y + h - h * 0.04);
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
