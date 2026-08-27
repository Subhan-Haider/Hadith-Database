import { prisma } from '@hadith-db/db';

const BASE_URL = 'https://hadeethenc.com/api/v1';
const DELAY_MS = 1000;

async function fetchJSON(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.statusText}`);
  return response.json();
}

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function importHadeethEnc() {
  console.log('Fetching supported languages from HadeethEnc...');
  const languages = await fetchJSON(`${BASE_URL}/languages`);
  
  // Create or find HadeethEnc collection
  let collection = await prisma.collection.findUnique({
    where: { slug: 'hadeethenc' }
  });

  if (!collection) {
    collection = await prisma.collection.create({
      data: {
        slug: 'hadeethenc',
        name: 'Hadeeth Encyclopedia',
        name_en: 'Hadeeth Encyclopedia',
        description: 'Verified translations of selected hadiths from HadeethEnc.com',
        source: 'hadeethenc.com',
      }
    });
    console.log('Created HadeethEnc collection');
  } else {
    console.log('Found existing HadeethEnc collection');
  }

  // Find or create a default edition for the base Arabic text
  let arabicEdition = await prisma.edition.findFirst({
    where: { collection_id: collection.id, language: 'ar' }
  });

  if (!arabicEdition) {
    arabicEdition = await prisma.edition.create({
      data: {
        collection_id: collection.id,
        name: 'HadeethEnc Arabic Base',
        language: 'ar',
        source: 'hadeethenc.com',
        version: '1.0.0'
      }
    });
  }
  
  // We'll just fetch a sample subset to avoid thousands of API calls for this demo
  // HadeethEnc has 72 languages. We will target Spanish, German, and a few others as requested by the user.
  const targetLangs = ['es', 'de', 'pt', 'it', 'fr', 'en'];
  const filteredLangs = languages.filter((l: any) => targetLangs.includes(l.code));
  
  console.log(`Will import translations for: ${filteredLangs.map((l:any) => l.native).join(', ')}`);

  // To map translations, we need to first fetch the base Arabic text and create Hadith records.
  // We'll fetch categories in Arabic first.
  console.log('Fetching categories...');
  const categories = await fetchJSON(`${BASE_URL}/categories/list/?language=ar`);
  
  // We will create a default book/chapter for them since HadeethEnc uses Categories
  let defaultBook = await prisma.book.findFirst({
    where: { collection_id: collection.id, book_number: 1 }
  });
  
  if (!defaultBook) {
     defaultBook = await prisma.book.create({
        data: {
           collection_id: collection.id,
           edition_id: arabicEdition.id,
           book_number: 1,
           title: 'General',
           title_ar: 'العام'
        }
     });
  }

  // To not overload the API, we will just fetch 1 page (up to 50 hadiths) for the first category.
  const categoryId = categories[0].id;
  console.log(`Fetching hadiths for category: ${categories[0].title}`);
  
  const arHadiths = await fetchJSON(`${BASE_URL}/hadeeths/list/?language=ar&category_id=${categoryId}&page=1&per_page=50`);
  
  const hadithIdMap = new Map(); // HadeethEnc ID -> DB Hadith ID
  
  // Insert base Arabic hadiths
  console.log(`Inserting ${arHadiths.data.length} base Arabic hadiths...`);
  for (const h of arHadiths.data) {
     // Create a chapter for the category if it doesn't exist
     let chapter = await prisma.chapter.findFirst({
        where: { book_id: defaultBook.id, chapter_number: parseInt(categoryId) }
     });
     if (!chapter) {
         chapter = await prisma.chapter.create({
             data: {
                 book_id: defaultBook.id,
                 chapter_number: parseInt(categoryId),
                 title: categories[0].title,
                 title_ar: categories[0].title
             }
         });
     }

     let dbHadith = await prisma.hadith.findFirst({
         where: { edition_id: arabicEdition.id, hadith_number: parseInt(h.id) }
     });
     
     if (!dbHadith) {
         dbHadith = await prisma.hadith.create({
            data: {
                collection_id: collection.id,
                edition_id: arabicEdition.id,
                book_id: defaultBook.id,
                chapter_id: chapter.id,
                hadith_number: parseInt(h.id),
                text_ar: h.title
            }
         });
     }
     hadithIdMap.set(h.id, dbHadith.id);
  }
  
  // Now fetch translations for each target language
  for (const lang of filteredLangs) {
     console.log(`\n--- Fetching translations for ${lang.native} (${lang.code}) ---`);
     
     let edition = await prisma.edition.findFirst({
         where: { collection_id: collection.id, language: lang.code }
     });
     
     if (!edition) {
         edition = await prisma.edition.create({
             data: {
                 collection_id: collection.id,
                 name: `HadeethEnc ${lang.native}`,
                 language: lang.code,
                 source: 'hadeethenc.com',
                 version: '1.0.0'
             }
         });
     }
     
     const translationsToInsert = [];
     
     // Fetch the translations for this category from the list endpoint
     try {
       const langHadiths = await fetchJSON(`${BASE_URL}/hadeeths/list/?language=${lang.code}&category_id=${categoryId}&page=1&per_page=50`);
       
       for (const h of langHadiths.data) {
         const dbHadithId = hadithIdMap.get(h.id);
         if (dbHadithId && h.title) {
             const existing = await prisma.translation.findFirst({
                 where: { hadith_id: dbHadithId, language: lang.code }
             });
             
             if (!existing) {
                 translationsToInsert.push({
                     hadith_id: dbHadithId,
                     edition_id: edition.id,
                     language: lang.code,
                     text: h.title, // The list endpoint returns the translated text in the 'title' field
                     translator: 'HadeethEnc'
                 });
             }
         }
       }
     } catch (e: any) {
       console.warn(`Could not fetch ${lang.code} translations list: ${e.message}`);
     }
     
     if (translationsToInsert.length > 0) {
         await prisma.translation.createMany({ data: translationsToInsert });
         console.log(`Inserted ${translationsToInsert.length} translations for ${lang.native}.`);
         
         // Log import job
         await prisma.importJob.create({
             data: {
                 dataset_version: '1',
                 source: 'hadeethenc',
                 edition: `HadeethEnc ${lang.native}`,
                 status: 'success',
                 record_count: translationsToInsert.length
             }
         });
     } else {
         console.log(`No new translations to insert for ${lang.native}.`);
     }
  }
}

importHadeethEnc()
  .then(() => console.log('HadeethEnc import completed!'))
  .catch(console.error)
  .finally(() => prisma.$disconnect());
