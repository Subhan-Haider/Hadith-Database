import { prisma } from '@hadith-db/db';
import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';

const collectionsList = [
  { 
    slug: 'bukhari', name: 'Sahih al-Bukhari', name_ar: 'صحيح البخاري',
    dir: 'Sahih_Al-Bukhari', file: 'sahih_al-bukhari_ahadith_mushakkala_mufassala.utf8.csv' 
  },
  { 
    slug: 'muslim', name: 'Sahih Muslim', name_ar: 'صحيح مسلم',
    dir: 'Sahih_Muslim', file: 'sahih_muslim_ahadith_mushakkala_mufassala.utf8.csv' 
  },
  { 
    slug: 'nasai', name: 'Sunan an-Nasa\'i', name_ar: 'سنن النسائي',
    dir: 'Sunan_Al-Nasai', file: 'sunan_al-nasai_ahadith_mushakkala_mufassala.utf8.csv' 
  },
  { 
    slug: 'abudawud', name: 'Sunan Abi Dawud', name_ar: 'سنن أبي داود',
    dir: 'Sunan_Abu-Dawud', file: 'sunan_abu-dawud_ahadith_mushakkala_mufassala.utf8.csv' 
  },
  { 
    slug: 'tirmidhi', name: 'Jami\' at-Tirmidhi', name_ar: 'جامع الترمذي',
    dir: 'Sunan_Al-Tirmidhi', file: 'sunan_al-tirmidhi_ahadith_mushakkala_mufassala.utf8.csv' 
  },
  { 
    slug: 'ibnmajah', name: 'Sunan Ibn Majah', name_ar: 'سنن ابن ماجه',
    dir: 'Sunan_Ibn-Maja', file: 'sunan_ibn-maja_ahadith_mushakkala_mufassala.utf8.csv' 
  }
];

const dataPath = path.join(__dirname, '../../../scratch/Open-Hadith-Data');

async function processCSV(filePath: string): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const records: any[] = [];
    fs.createReadStream(filePath)
      .pipe(parse({
        delimiter: ',',
        relax_quotes: true,
        relax_column_count: true,
        skip_empty_lines: true,
        quote: '"',
        escape: '"', // CSV standard escape for quotes is "" not \
        columns: false
      }))
      .on('data', (record) => {
        records.push(record);
      })
      .on('end', () => resolve(records))
      .on('error', (err) => reject(err));
  });
}

async function importDataset() {
  console.log('Starting CSV import process...');

  for (const collMeta of collectionsList) {
    console.log(`\nImporting ${collMeta.name}...`);
    try {
      const filePath = path.join(dataPath, collMeta.dir, collMeta.file);
      if (!fs.existsSync(filePath)) {
        console.warn(`File not found: ${filePath}, skipping...`);
        continue;
      }

      const records = await processCSV(filePath);
      console.log(`Parsed ${records.length} records from CSV.`);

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
            source: 'Open-Hadith-Data'
          }
        });
      }

      let edition = await prisma.edition.findFirst({ where: { collection_id: collection.id, name: 'Open-Hadith-Data Edition' } });
      if (!edition) {
        edition = await prisma.edition.create({
          data: {
            collection_id: collection.id,
            name: 'Open-Hadith-Data Edition',
            language: 'Arabic',
            source: 'https://github.com/mhashim6/Open-Hadith-Data',
            version: '1.0.0'
          }
        });
      }

      const bookNumber = 1;
      const book = await prisma.book.upsert({
        where: { edition_id_book_number: { edition_id: edition.id, book_number: bookNumber } },
        update: {},
        create: {
          collection_id: collection.id,
          edition_id: edition.id,
          book_number: bookNumber,
          title: `All Hadiths of ${collMeta.name}`,
          title_en: `All Hadiths of ${collMeta.name}`,
          source_reference: `Book 1`
        }
      });

      const chapterNumber = 1;
      const chapter = await prisma.chapter.upsert({
        where: { book_id_chapter_number: { book_id: book.id, chapter_number: chapterNumber } },
        update: {},
        create: {
          book_id: book.id,
          chapter_number: chapterNumber,
          title: `Chapter 1`
        }
      });

      console.log(`Inserting ${records.length} hadiths for ${collMeta.name}...`);
      
      const batchSize = 1000;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        
        await prisma.$transaction(async (tx: any) => {
          for (const record of batch) {
            let idStr = record[0];
            let hadithNum = parseInt(idStr.replace(/["']/g, ''));
            if (isNaN(hadithNum)) {
               hadithNum = i + batch.indexOf(record) + 1;
            }

            const hadithText = record[1] || '';
            const commentary = record[2] || '';

            await tx.hadith.upsert({
              where: { edition_id_hadith_number: { edition_id: edition.id, hadith_number: hadithNum } },
              update: {},
              create: {
                collection_id: collection.id,
                edition_id: edition.id,
                book_id: book.id,
                chapter_id: chapter.id,
                hadith_number: hadithNum,
                text_ar: hadithText,
                reference: commentary ? JSON.stringify({ commentary }) : null,
              }
            });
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
