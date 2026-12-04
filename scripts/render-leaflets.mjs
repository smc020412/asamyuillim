// 배포 폴더의 원본 PDF를 읽어 기존 뷰어가 사용하는 SVG를 만든다.
// 변환 자원은 각 페이지에서 정리하며, 소스 저장소의 PDF와 SVG는 건드리지 않는다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as mupdf from "mupdf";

const site = process.argv[2];
if (!site) throw new Error("Usage: node scripts/render-leaflets.mjs <build-directory>");

const leaflets = join(site, "media", "leaflets");
const editions = { ko: "한국어", en: "영문", ja: "일본어", vi: "베트남어" };
// 뷰어는 앞뒤 표지 한 면씩과 내지 일곱 펼침면을 읽는다.
const sheetCount = 9;

function renderSheet(page, bounds) {
  const buffer = new mupdf.Buffer();
  const writer = new mupdf.DocumentWriter(buffer, "svg", "");
  try {
    const device = writer.beginPage(bounds);
    try {
      page.run(device, mupdf.Matrix.identity);
      device.close();
    } finally {
      device.destroy();
    }
    writer.endPage();
    writer.close();
    const svg = buffer.asString();
    if (!svg.includes("viewBox=") || !/<(?:path|image|use|text)\b/.test(svg)) {
      throw new Error("The PDF page did not produce a visible SVG");
    }
    return svg;
  } finally {
    writer.destroy();
    buffer.destroy();
  }
}

for (const [code, label] of Object.entries(editions)) {
  const filename = `아산율림 밤수출홍보책자_${label}_사이트.pdf`;
  const pdf = mupdf.Document.openDocument(readFileSync(join(leaflets, filename)), "application/pdf");
  try {
    if (pdf.countPages() !== sheetCount) {
      throw new Error(`${filename}: expected ${sheetCount} PDF pages, got ${pdf.countPages()}`);
    }
    const target = join(leaflets, "book", code);
    mkdirSync(target, { recursive: true });
    for (let index = 0; index < sheetCount; index++) {
      const page = pdf.loadPage(index);
      try {
        const bounds = page.getBounds();
        const [left, top, right, bottom] = bounds;
        const portrait = right - left < bottom - top;
        const cover = index === 0 || index === sheetCount - 1;
        if (portrait !== cover) {
          throw new Error(`${filename}: unexpected page orientation on PDF page ${index + 1}`);
        }
        writeFileSync(join(target, `sheet-${index + 1}.svg`), renderSheet(page, bounds));
      } finally {
        page.destroy();
      }
    }
    console.log(`${code}: converted ${sheetCount} PDF pages`);
  } finally {
    pdf.destroy();
  }
}
