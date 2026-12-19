// One-shot builder: traces the attached logo into clean SVG + brand-palette variants.
// Geometry derived from pixel analysis of /tmp/arena-coding-uploads/file_0000000010a88211ae826adcec577f34.png
// (canvas 1254x1254, dark #1D1D23 -> ink #141413, red #CA4D4B -> terracotta #cc785c).
const fs = require("fs");
const sharp = require("sharp");

const INK = "#141413";
const TERRA = "#cc785c";
const CREAM = "#faf9f5";

// Left door: perspective trapezoid with rounded corners + inner window cutout (evenodd).
const DOOR = `
  <path fill="${INK}" fill-rule="evenodd" d="
    M 213 285 Q 213 225 265 254 L 477 372 Q 498 384 498 408 L 498 729 Q 498 745 483 756
    L 386 826 Q 370 838 353 849 L 255 913 Q 213 940 213 890 Z
    M 317 371 Q 317 357 328 366 L 425 442 Q 436 451 436 463 L 436 736 Q 436 748 424 756
    L 328 823 Q 317 831 317 817 Z"/>`;

// Left handle: two chamfered bars (red) overlapping the door edge; right side is a mirror.
const HANDLE = `
  <g fill="${TERRA}">
    <path d="M 88 552 L 198 552 Q 206 552 211 557 L 272 598 Q 279 603 279 611
             Q 279 612 271 612 L 118 612 Q 111 612 106 606 L 84 583 Q 80 579 80 573
             Q 80 556 88 552 Z"/>
    <path d="M 110 642 L 271 642 Q 279 642 279 650 L 279 676 Q 279 684 272 687
             L 134 692 Q 127 692 124 686 L 106 651 Q 102 647 102 643 Z"/>
  </g>`;

// Four-point sparkle, quadratic concave arcs, D2-symmetric around (626,435).
const STAR = `<path fill="${TERRA}" d="M 626 316 C 626 352 651 435 728 435 C 651 435 626 518 626 554 C 626 518 601 435 524 435 C 601 435 626 352 626 316 Z"/>`;

// Perspective stair slabs (widest at the bottom), background shows through the gaps.
const STEPS = `<g fill="${INK}">
  <path d="M 578 692 L 675 692 L 689 713 L 564 713 Z"/>
  <path d="M 553 729 L 701 729 L 722 759 L 533 759 Z"/>
  <path d="M 518 780 L 735 780 L 765 824 L 489 824 Z"/>
  <path d="M 469 847 L 784 847 L 843 908 L 410 908 Z"/>
  <path d="M 395 929 L 856 929 L 907 1001 L 347 1001 Z"/>
</g>`;

const MARK = `
  <g>
    ${STEPS}
    ${DOOR}
    <g transform="translate(1254 0) scale(-1 1)">${DOOR}</g>
    ${STAR}
    ${HANDLE}
    <g transform="translate(1254 0) scale(-1 1)">${HANDLE}</g>
  </g>`;

const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1254 1254" width="1254" height="1254">${MARK}
</svg>`;

const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1254 1254" width="1254" height="1254">
  <rect width="1254" height="1254" rx="240" fill="${CREAM}"/>
  <g transform="translate(627 636) scale(0.76) translate(-627 -613)">${MARK}</g>
</svg>`;

fs.writeFileSync("logo-mark.svg", markSvg.trim() + "\n");
fs.writeFileSync("logo.svg", tileSvg.trim() + "\n");

(async () => {
  for (const [file, size] of [["favicon-32.png", 32], ["favicon-180.png", 180], ["logo-512.png", 512]]) {
    await sharp(Buffer.from(tileSvg)).resize(size, size).png().toFile(file);
    console.log("wrote", file, size);
  }
  // Proof renders for visual QA (not committed)
  await sharp(Buffer.from(tileSvg)).resize(512, 512).flatten({ background: "#ffffff" }).png().toFile("/tmp/qa-tile.png");
  await sharp(Buffer.from(markSvg)).resize(512, 512).flatten({ background: "#ffffff" }).png().toFile("/tmp/qa-mark.png");
  console.log("qa renders done");
})().catch((e) => { console.error(e); process.exit(1); });
