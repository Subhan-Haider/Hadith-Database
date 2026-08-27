import { Router } from 'express';
import { prisma } from '@hadith-db/db';

import { authenticateToken, AuthRequest } from '../middleware/auth';
import { sendNotificationEmail } from '../lib/email';

export const adminRouter = Router();

// Middleware to protect admin routes
adminRouter.use(authenticateToken);

adminRouter.post('/import/validate', async (req, res) => {
  try {
    const { dataset } = req.body;
    // Perform dry-run validation here
    // Checking for missing fields, duplicate references, invalid relationships
    const errors = [];
    const warnings = [];

    if (!dataset.collection) errors.push('Missing collection metadata');
    if (!dataset.books || !dataset.books.length) errors.push('No books found');
    
    // Additional validation logic...
    
    res.json({ valid: errors.length === 0, errors, warnings });
  } catch (error) {
    res.status(500).json({ error: 'Validation failed', details: (error as any).message });
  }
});

adminRouter.post('/import', async (req: AuthRequest, res: any) => {
  try {
    const { dataset, adminId } = req.body;
    
    // Transactional Import
    await prisma.$transaction(async (tx) => {
      // 1. Create or Update Collection
      const collection = await tx.collection.upsert({
        where: { slug: dataset.collection.slug },
        update: {},
        create: dataset.collection
      });

      // 2. Create Edition
      const edition = await tx.edition.create({
        data: {
          ...dataset.edition,
          collection_id: collection.id
        }
      });

      // 3. Import Books & Chapters & Hadiths
      // Chunking for performance would go here
      for (const b of dataset.books) {
        const book = await tx.book.create({
          data: { ...b, collection_id: collection.id, edition_id: edition.id }
        });
        
        for (const c of b.chapters) {
          const chapter = await tx.chapter.create({
            data: { ...c, book_id: book.id }
          });
          
          for (const h of c.hadiths) {
            const hadith = await tx.hadith.create({
              data: {
                ...h,
                collection_id: collection.id,
                edition_id: edition.id,
                book_id: book.id,
                chapter_id: chapter.id
              }
            });
            
            // Translations
            if (h.translations) {
              await tx.translation.createMany({
                data: h.translations.map((t: any) => ({
                  ...t,
                  hadith_id: hadith.id,
                  edition_id: edition.id
                }))
              });
            }
          }
        }
      }

      // 4. Log Import
      await tx.importJob.create({
        data: {
          dataset_version: dataset.version || '1.0.0',
          source: dataset.source || 'unknown',
          edition: edition.id,
          status: 'success'
        }
      });

      // 5. Audit Log
      await tx.auditLog.create({
        data: {
          admin_id: adminId || 'system',
          action: 'IMPORT_DATASET',
          record_id: edition.id,
          new_value: `Imported version ${dataset.version}`
        }
      });
    }, {
      maxWait: 10000,
      timeout: 600000 // 10 minutes timeout for large datasets
    });

    // Send notification
    if (req.user?.email) {
      await sendNotificationEmail(
        req.user.email,
        'Dataset Import Successful',
        `The dataset "${dataset.collection.name}" (version ${dataset.version || '1.0.0'}) has been successfully imported into the database.`
      );
    }

    res.json({ success: true, message: 'Dataset imported successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Import failed and rolled back', details: (error as any).message });
  }
});

adminRouter.get('/stats', async (req, res) => {
  try {
    const [collections, editions, books, chapters, hadiths, translations] = await Promise.all([
      prisma.collection.count(),
      prisma.edition.count(),
      prisma.book.count(),
      prisma.chapter.count(),
      prisma.hadith.count(),
      prisma.translation.count()
    ]);
    res.json({ collections, editions, books, chapters, hadiths, translations });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

adminRouter.put('/hadiths/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body.data;
    const adminId = req.body.adminId;

    const previous = await prisma.hadith.findUnique({ where: { id } });

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.hadith.update({
        where: { id },
        data: updateData
      });
      
      await tx.auditLog.create({
        data: {
          admin_id: adminId || 'system',
          action: 'UPDATE_HADITH',
          record_id: id,
          previous_value: JSON.stringify(previous),
          new_value: JSON.stringify(result)
        }
      });

      return result;
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});
