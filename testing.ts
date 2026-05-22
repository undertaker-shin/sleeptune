import fs from 'fs';
import youtubedl from 'youtube-dl-exec';

async function test() {
  try {
    const subprocess = youtubedl.exec('https://www.youtube.com/watch?v=dQw4w9WgXcQ', {
      format: 'bestaudio',
      output: '-'
    });
    
    subprocess.stdout?.pipe(fs.createWriteStream('out.mp3'));
    
    subprocess.on('close', () => {
      console.log('done');
    });
  } catch (e) {
    console.error(e);
  }
}
test();
