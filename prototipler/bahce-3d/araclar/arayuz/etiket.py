import asyncio
from playwright.async_api import async_playwright
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--allow-file-access-from-files'])
    for t in 'sogut akca_agac mavi_cam egri_agac dev_agac burgu isik_agaci parilti'.split():
      g=await b.new_page(viewport={'width':600,'height':840});await g.goto('file://'+__import__('os').path.abspath('etiket.html')+'#'+t);await g.wait_for_timeout(500);await g.screenshot(path=f'out/e_{t}.png');await g.close()
    await b.close()
asyncio.run(m())
