import { prisma } from '@hadith-db/db';

const COLLECTIONS = ['bukhari', 'muslim', 'nasai', 'abudawud', 'tirmidhi', 'ibnmajah'];

async function fetchJSON(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.statusText}`);
  return response.json();
}

async function importTranslations() {
  console.log('Fetching editions metadata...');
  const editionsMetadata = await fetchJSON('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions.min.json');

  for (const collectionSlug of COLLECTIONS) {
    const dbCollection = await prisma.collection.findUnique({ where: { slug: collectionSlug } });
    if (!dbCollection) {
      console.warn(`Collection ${collectionSlug} not found in DB. Skipping.`);
      continue;
    }

    const apiCollectionData = editionsMetadata[collectionSlug];
    if (!apiCollectionData || !apiCollectionData.collection) {
      console.warn(`Collection ${collectionSlug} not found in hadith-api metadata. Skipping.`);
      continue;
    }

    console.log(`\n--- Processing translations for ${collectionSlug} ---`);
    console.log(`Loading existing hadiths into memory for faster matching...`);
    
    // Load all existing hadiths for this collection into memory
    const existingHadithsList = await prisma.hadith.findMany({
      where: { collection_id: dbCollection.id },
      select: { id: true, hadith_number: true, text_ar: true }
    });
    
    const hadithMap = new Map<number, Array<typeof existingHadithsList[0]>>();
    for (const h of existingHadithsList) {
      if (!hadithMap.has(h.hadith_number)) {
        hadithMap.set(h.hadith_number, []);
      }
      hadithMap.get(h.hadith_number)!.push(h);
    }
    
    console.log(`Loaded ${existingHadithsList.length} hadiths into ${hadithMap.size} unique numbers for ${collectionSlug}.`);

    for (const edition of apiCollectionData.collection) {
      if (edition.language === 'Arabic') {
        console.log(`[Arabic] Processing edition ${edition.name} to backfill missing base text...`);
      } else {
        console.log(`[Translation] Importing ${edition.language} translation from ${edition.name}...`);
      }
      
      try {
        const editionData = await fetchJSON(edition.linkmin);
        const hadiths = editionData.hadiths;

        if (!hadiths || !Array.isArray(hadiths)) {
          console.warn(`No hadiths array found in ${edition.name}`);
          continue;
        }

        // Create or get Edition record
        let dbEdition = await prisma.edition.findFirst({
          where: { collection_id: dbCollection.id, name: edition.name }
        });

        if (!dbEdition) {
          dbEdition = await prisma.edition.create({
            data: {
              collection_id: dbCollection.id,
              name: edition.name,
              language: edition.language,
              translator: edition.author,
              source: edition.source,
              source_url: edition.linkmin,
              version: '1.0.0'
            }
          });
        }

        // Create or find pending import job
        let importJob = await prisma.importJob.findFirst({
          where: { edition: edition.name, dataset_version: '1.1', status: 'success' }
        });
        
        if (importJob) {
           console.log(`Skipping ${edition.name} because it was already successfully imported.`);
           continue;
        }
        
        importJob = await prisma.importJob.create({
          data: {
            dataset_version: '1.1',
            source: 'fawazahmed0/hadith-api',
            edition: edition.name,
            status: 'pending'
          }
        });

        console.log(`Processing ${hadiths.length} hadiths for ${edition.name}...`);

        let processedCount = 0;
        
        if (edition.language === 'Arabic') {
           // We are backfilling text_ar on the base records.
           // Since Prisma doesn't support bulk updates nicely, we'll do an efficient batched transaction 
           // for the few that actually need updates.
           const updates = [];
            for (const h of hadiths) {
              const existingHadiths = hadithMap.get(h.hadithnumber);
              if (existingHadiths) {
                  for (const existingHadith of existingHadiths) {
                      if (!existingHadith.text_ar || existingHadith.text_ar.trim().length === 0) {
                          updates.push(prisma.hadith.update({
                             where: { id: existingHadith.id },
                             data: { text_ar: h.text }
                          }));
                          // Update in memory map to avoid duplicate updates across multiple arabic editions
                          existingHadith.text_ar = h.text;
                          processedCount++;
                      }
                  }
              }
            }
           
           if (updates.length > 0) {
              await prisma.$transaction(updates);
           }
        } else {
           // We are inserting translations. 
           // Find existing translations for this edition to prevent duplicates
           const existingTranslations = await prisma.translation.findMany({
             where: { edition_id: dbEdition.id },
             select: { hadith_id: true }
           });
           
           const existingTranslationHadithIds = new Set(existingTranslations.map(t => t.hadith_id));
           
           const newTranslations = [];
            for (const h of hadiths) {
              const existingHadiths = hadithMap.get(h.hadithnumber);
              if (existingHadiths) {
                  for (const existingHadith of existingHadiths) {
                      if (!existingTranslationHadithIds.has(existingHadith.id)) {
                          newTranslations.push({
                              hadith_id: existingHadith.id,
                              edition_id: dbEdition.id,
                              language: edition.language,
                              text: h.text,
                              translator: edition.author
                          });
                          // Add to set to prevent duplicates if data has duplicate hadith numbers
                          existingTranslationHadithIds.add(existingHadith.id);
                          processedCount++;
                      }
                  }
              }
            }
           
           if (newTranslations.length > 0) {
              // Batch inserts
              const batchSize = 5000;
              for (let i = 0; i < newTranslations.length; i += batchSize) {
                  const batch = newTranslations.slice(i, i + batchSize);
                  await prisma.translation.createMany({
                      data: batch
                  });
              }
           }
        }

        await prisma.importJob.update({
          where: { id: importJob.id },
          data: { status: 'success', record_count: processedCount }
        });

        console.log(`Successfully processed ${processedCount} new records for ${edition.name}.`);
      } catch (err: any) {
        console.error(`Error importing ${edition.name}: ${err.message}`);
      }
    }
  }
}

importTranslations()
  .then(() => {
    console.log('All translations imported successfully.');
  })
  .catch(console.error)
  .finally(() => prisma.$disconnect());
