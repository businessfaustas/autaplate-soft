// Generates a placeholder AUTAPLATE wordmark (public/logo.png + logo.svg). Replace with the real logo file any time.
import { createRequire } from "node:module"; import { execSync } from "node:child_process";
const { chromium } = createRequire(execSync("npm root -g").toString().trim() + "/")("playwright");
import { writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";
const font = "data:font/ttf;base64," + readFileSync("node_modules/@expo-google-fonts/inter/800ExtraBold/Inter_800ExtraBold.ttf").toString("base64");
const html = (w,h)=>`<html><head><style>@font-face{font-family:I;src:url(${font}) format("truetype")}html,body{margin:0;background:transparent}
.l{width:${w}px;height:${h}px;display:flex;align-items:center;font:800 ${h*0.62}px I;letter-spacing:${h*0.05}px;color:#fff}
.r{color:#E00000}.b{display:inline-block;width:${h*0.16}px;height:${h*0.66}px;background:#E00000;transform:skewX(-20deg);margin:0 ${h*0.12}px}</style></head>
<body><div class="l">AUTA<span class="b"></span><span class="r">PLATE</span></div></body></html>`;
const br = await chromium.launch(); const pg = await br.newPage({ deviceScaleFactor: 2, viewport:{width:640,height:120} });
await pg.setContent(html(640,120)); await pg.evaluate(()=>document.fonts.ready);
await pg.screenshot({ path: "public/logo.png", omitBackground: true, clip:{x:0,y:0,width:640,height:120} });
await br.close();
writeFileSync("public/logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 120"><text x="0" y="86" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="74" fill="#fff" letter-spacing="6">AUTA<tspan fill="#E00000">/PLATE</tspan></text></svg>`);
