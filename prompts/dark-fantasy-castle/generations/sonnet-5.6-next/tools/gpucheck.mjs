import { launch, gpuInfo } from './browser.mjs';
const { browser, page, executablePath } = await launch();
await page.goto('about:blank');
console.log(executablePath);
console.log(await gpuInfo(page));
await browser.close();
