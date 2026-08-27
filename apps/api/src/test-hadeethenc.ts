const BASE_URL = 'https://hadeethenc.com/api/v1';

async function test() {
  const categories = await (await fetch(`${BASE_URL}/categories/list/?language=es`)).json();
  console.log("ES Categories count:", categories.length);
  if (categories.length > 0) {
    const catId = categories[0].id;
    console.log("ES Category 0 ID:", catId, "Title:", categories[0].title);
    
    const hadiths = await (await fetch(`${BASE_URL}/hadeeths/list/?language=es&category_id=${catId}&page=1&per_page=5`)).json();
    console.log("ES Hadiths in cat:", hadiths.data.length);
    if (hadiths.data.length > 0) {
      console.log("Sample hadith ID:", hadiths.data[0].id);
      
      const details = await (await fetch(`${BASE_URL}/hadeeth/one/?language=es&id=${hadiths.data[0].id}`)).json();
      console.log("Details for hadith:", Object.keys(details));
      console.log("hadeeth text:", details.hadeeth);
    }
  }
}

test().catch(console.error);
