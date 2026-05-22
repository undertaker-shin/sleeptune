async function test() {
    try {
        const res = await fetch("https://pipedapi.kavin.rocks/streams/dQw4w9WgXcQ");
        const text = await res.text();
        console.log("Text: ", text.substring(0, 100));
    } catch(e) {
        console.error(e);
    }
}
test();
