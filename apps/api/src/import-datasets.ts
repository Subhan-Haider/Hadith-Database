import { prisma } from '@hadith-db/db';

const collectionsList = [
  { slug: 'bukhari', name: 'Sahih al-Bukhari', name_ar: 'صحيح البخاري' },
  { slug: 'muslim', name: 'Sahih Muslim', name_ar: 'صحيح مسلم' },
  { slug: 'nasai', name: 'Sunan an-Nasa\'i', name_ar: 'سنن النسائي' },
  { slug: 'abudawud', name: 'Sunan Abi Dawud', name_ar: 'سنن أبي داود' },
  { slug: 'tirmidhi', name: 'Jami\' at-Tirmidhi', name_ar: 'جامع الترمذي' },
  { slug: 'ibnmajah', name: 'Sunan Ibn Majah', name_ar: 'سنن ابن ماجه' }
];

async function fetchJson(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch ${url}`);
  return response.json();
}

async function importDataset() {
  console.log('Starting import process...');

  for (const collMeta of collectionsList) {
    console.log(`\nImporting ${collMeta.name}...`);
    try {
      // Fetch Data
      const araData = await fetchJson(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${collMeta.slug}.json`);
      const engData = await fetchJson(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-${collMeta.slug}.json`);
      
      const booksMap = araData.metadata.section_details;

      // 1. Collection
      let collection = await prisma.collection.findUnique({ where: { slug: collMeta.slug } });
      if (!collection) {
        collection = await prisma.collection.create({
          data: {
            slug: collMeta.slug,
            name: collMeta.name,
            name_ar: collMeta.name_ar,
            name_en: collMeta.name,
            compiler: collMeta.name.includes('Bukhari') ? 'Imam Bukhari' : 
                      collMeta.name.includes('Muslim') ? 'Imam Muslim' : 
                      collMeta.name.includes('Nasa\'i') ? 'Imam an-Nasa\'i' :
                      collMeta.name.includes('Dawud') ? 'Imam Abu Dawud' :
                      collMeta.name.includes('Tirmidhi') ? 'Imam at-Tirmidhi' :
                      collMeta.name.includes('Majah') ? 'Imam Ibn Majah' : 'Unknown',
            source: 'fawazahmed0/hadith-api'
          }
        });
      }

      // 2. Edition
      let edition = await prisma.edition.findFirst({ where: { collection_id: collection.id, name: 'Standard Edition' } });
      if (!edition) {
        edition = await prisma.edition.create({
          data: {
            collection_id: collection.id,
            name: 'Standard Edition',
            language: 'Arabic & English',
            source: 'fawazahmed0/hadith-api',
            version: '1.0.0'
          }
        });
      }

      // 3. Import Books (Sections)
      const bookRecords: any = {};
      const chapterRecords: any = {};
      
      for (const [key, details] of Object.entries(booksMap)) {
        const bookNumber = parseInt(key) || 0;
        const d = details as any;
        const book = await prisma.book.upsert({
          where: { edition_id_book_number: { edition_id: edition.id, book_number: bookNumber } },
          update: {},
          create: {
            collection_id: collection.id,
            edition_id: edition.id,
            book_number: bookNumber,
            title: araData.metadata.sections[key] || `Book ${key}`,
            title_en: engData.metadata.sections[key] || `Book ${key}`,
            source_reference: `Book ${d.hadithnumber_first} to ${d.hadithnumber_last}`
          }
        });
        bookRecords[bookNumber] = book;

        // Create a default chapter for the book since fawazahmed API doesn't provide chapters easily in this version
        const chapter = await prisma.chapter.upsert({
          where: { book_id_chapter_number: { book_id: book.id, chapter_number: 1 } },
          update: {},
          create: {
            book_id: book.id,
            chapter_number: 1,
            title: `Chapter 1 of ${book.title}`
          }
        });
        chapterRecords[bookNumber] = chapter;
      }

      // 4. Import Hadiths & Translations
      console.log(`Processing ${araData.hadiths.length} hadiths for ${collMeta.name}...`);
      
      // Batch inserts to prevent memory/transaction limits
      const batchSize = 1000;
      for (let i = 0; i < araData.hadiths.length; i += batchSize) {
        const araBatch = araData.hadiths.slice(i, i + batchSize);
        
        await prisma.$transaction(async (tx: any) => {
          for (const araH of araBatch) {
            const hadithNum = parseInt(araH.hadithnumber);
            if(isNaN(hadithNum)) continue;

            const bookNum = araH.reference?.book || 0;
            const book = bookRecords[bookNum] || bookRecords[0];
            const chapter = chapterRecords[bookNum] || chapterRecords[0];

            if(!book || !chapter) continue; // Skip if metadata is corrupted

            // Find matching english translation
            const engH = engData.hadiths.find((h: any) => h.hadithnumber === araH.hadithnumber);

            const hadith = await tx.hadith.upsert({
              where: { edition_id_hadith_number: { edition_id: edition.id, hadith_number: hadithNum } },
              update: {},
              create: {
                collection_id: collection.id,
                edition_id: edition.id,
                book_id: book.id,
                chapter_id: chapter.id,
                hadith_number: hadithNum,
                text_ar: araH.text,
                grade: araH.grades?.length ? araH.grades[0].grade : null,
                reference: araH.reference ? JSON.stringify(araH.reference) : null
              }
            });

            if (engH && engH.text && engH.text.trim().length > 0) {
              await tx.translation.create({
                data: {
                  hadith_id: hadith.id,
                  edition_id: edition.id,
                  language: 'en',
                  text: engH.text
                }
              });
            }
          }
        }, { timeout: 300000 });
        console.log(`- Inserted batch ${Math.floor(i / batchSize) + 1}`);
      }
      
      console.log(`Completed ${collMeta.name}.`);

    } catch (e: any) {
      console.error(`Error importing ${collMeta.name}: ${e.message}`);
    }
  }

  console.log('All collections processed successfully!');
}

importDataset().catch(console.error).finally(() => prisma.$disconnect());
