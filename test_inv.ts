async function test() {
    const instances = [
        "https://invidious.nerdvpn.de",
        "https://yt.chocolatemoo53.com",
        "https://inv.nadeko.net"
      ];
      for (const url of instances) {
        try {
            console.log("Trying", url)
            const res = await fetch(`${url}/api/v1/videos/dQw4w9WgXcQ`);
            if (res.ok) {
                const data = await res.json();
                const audio = data.adaptiveFormats?.find((f: any) => f.type.startsWith('audio/'));
                if (audio) {
                    console.log("Found: ", audio.url.substring(0, 50));
                    const r = await fetch(audio.url, { method: 'HEAD' });
                    console.log("HEAD status", r.status);
                    return;
                }
            } else {
               console.log("Status", res.status);
            }
        } catch(e) {}
      }
}
test();
