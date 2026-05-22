import ytdl from '@distube/ytdl-core';
import fs from 'fs';

async function test() {
   try {
       const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
       const info = await ytdl.getInfo(url);
       const targetFormat = ytdl.chooseFormat(info.formats, { quality: 'highestaudio' });
       console.log("Format url: ", targetFormat.url);
       const r = await fetch(targetFormat.url);
       console.log("Response status:", r.status);
   } catch (e) {
       console.error("error: ", e);
   }
}
test();
