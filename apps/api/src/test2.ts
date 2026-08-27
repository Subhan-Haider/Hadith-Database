const BASE_URL = 'https://hadeethenc.com/api/v1';

async function test() {
  const hadiths = await (await fetch(`${BASE_URL}/hadeeths/list/?language=es&category_id=1&page=1&per_page=1`)).json();
  console.log("Response:", JSON.stringify(hadiths, null, 2));
}

test().catch(console.error);
