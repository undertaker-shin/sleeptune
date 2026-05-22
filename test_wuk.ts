async function test() {
    try {
        const res = await fetch("https://co.wuk.sh/api/json", {
            method: "POST",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                isAudioOnly: true
            })
        });
        const data = await res.json();
        console.log("Cobalt data: ", data);
        if (data.url) {
            const r = await fetch(data.url, { method: 'HEAD' });
            console.log("Download URL response:", r.status);
        }
    } catch(e) {
        console.error(e);
    }
}
test();
