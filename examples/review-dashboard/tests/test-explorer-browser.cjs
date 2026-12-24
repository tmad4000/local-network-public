const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    for (const width of [1280, 390]) {
      const page=await browser.newPage({viewport:{width,height:850}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(6000);
      await page.goto(pathToFileURL(path.resolve(__dirname,'../site/Lists.html')).href);
      const bar=page.locator('#nx-bar'), explorer=page.locator('.nx');
      const choose=name=>bar.getByRole('button',{name,exact:true}).click();
      await choose('Explorer');
      await explorer.locator('section input').fill('Alex Example');
      await explorer.locator('section button.row').first().click();
      const panel=explorer.locator('aside').last();
      await panel.getByText('Open profile ↗').waitFor();
      assert.match(await panel.innerText(),/Source listing/);
      assert.doesNotMatch(await panel.innerText(),/Documented member/);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.reload();
      await panel.getByText('Open profile ↗').waitFor();
      await panel.getByText('← Back to roster').click();
      await choose('Table');
      await page.locator('#list-rows').waitFor();
      await choose('Explorer');
      assert.equal(await explorer.locator('section input').inputValue(),'Alex Example');
      await choose('Hierarchy');
      await page.locator('#folder-tree').waitFor();
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('Explorer desktop, mobile, evidence, reload and view switching passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
