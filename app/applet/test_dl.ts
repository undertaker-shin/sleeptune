import youtubedl from 'youtube-dl-exec';
import path from 'path';
import fs from 'fs';

async function test() {
  const id = 'dQw4w9WgXcQ';
  const audioFilePath = path.join(process.cwd(), `${id}.mp3`);
  try {
    const subprocess = youtubedl.exec(`https://www.youtube.com/watch?v=${id}`, {
      format: 'bestaudio',
      output: audioFilePath
    });
    
    subprocess.on('close', (code) => {
      console.log('done, code =', code);
      console.log('exists?', fs.existsSync(audioFilePath));
    });
    subprocess.on('error', (err) => {
        console.error('subprocess err:', err);
    });
  } catch(e) {
    console.error(e);
  }
}
test();
