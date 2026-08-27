import { Router } from 'express';
import { prisma } from '@hadith-db/db';

export const publicRouter = Router();

const paginate = (pageStr?: string, limitStr?: string) => {
  const page = Math.max(1, parseInt(pageStr as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(limitStr as string) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

const formatPagination = (page: number, limit: number, total: number, results: any[]) => ({
  results,
  page,
  limit,
  total,
  hasNext: skip + results.length < total,
  hasPrevious: page > 1,
});

publicRouter.get('/collections', async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query.page as string, req.query.limit as string);
    const [total, results] = await prisma.$transaction([
      prisma.collection.count(),
      prisma.collection.findMany({ skip, take: limit })
    ]);
    res.json({
      results, page, limit, total,
      hasNext: skip + results.length < total,
      hasPrevious: page > 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/collections/:id', async (req, res) => {
  try {
    const collection = await prisma.collection.findUnique({ where: { id: req.params.id } });
    if (!collection) return res.status(404).json({ error: 'Not found' });
    res.json(collection);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/collections/:id/editions', async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query.page as string, req.query.limit as string);
    const where = { collection_id: req.params.id };
    const [total, results] = await prisma.$transaction([
      prisma.edition.count({ where }),
      prisma.edition.findMany({ where, skip, take: limit })
    ]);
    res.json({
      results, page, limit, total,
      hasNext: skip + results.length < total,
      hasPrevious: page > 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/collections/:id/books', async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query.page as string, req.query.limit as string);
    const where = { collection_id: req.params.id };
    const [total, results] = await prisma.$transaction([
      prisma.book.count({ where }),
      prisma.book.findMany({ where, skip, take: limit, orderBy: { book_number: 'asc' } })
    ]);
    res.json({
      results, page, limit, total,
      hasNext: skip + results.length < total,
      hasPrevious: page > 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/books/:id/chapters', async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query.page as string, req.query.limit as string);
    const where = { book_id: req.params.id };
    const [total, results] = await prisma.$transaction([
      prisma.chapter.count({ where }),
      prisma.chapter.findMany({ where, skip, take: limit, orderBy: { chapter_number: 'asc' } })
    ]);
    res.json({
      results, page, limit, total,
      hasNext: skip + results.length < total,
      hasPrevious: page > 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/chapters/:id/hadiths', async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query.page as string, req.query.limit as string);
    const where = { chapter_id: req.params.id };
    const [total, results] = await prisma.$transaction([
      prisma.hadith.count({ where }),
      prisma.hadith.findMany({ 
        where, skip, take: limit, 
        orderBy: { hadith_number: 'asc' },
        include: { translations: true }
      })
    ]);
    res.json({
      results, page, limit, total,
      hasNext: skip + results.length < total,
      hasPrevious: page > 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/hadiths/:id', async (req, res) => {
  try {
    const hadith = await prisma.hadith.findUnique({
      where: { id: req.params.id },
      include: {
        collection: true,
        edition: true,
        book: true,
        chapter: true,
        translations: true
      }
    });
    if (!hadith) return res.status(404).json({ error: 'Not found' });
    res.json(hadith);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/search', async (req, res) => {
  try {
    const { q, collection, edition, book, language } = req.query;
    if (!q) return res.status(400).json({ error: 'Search query required' });
    
    const { page, limit, skip } = paginate(req.query.page as string, req.query.limit as string);
    
    // Very basic search using Prisma full text search capabilities (depends on PG setup)
    // Here we use simple contains for demonstration. In production, consider db.Text search vectors.
    const where: any = {
      OR: [
        { text_ar: { contains: q as string, mode: 'insensitive' } },
        { translations: { some: { text: { contains: q as string, mode: 'insensitive' } } } }
      ]
    };
    if (collection) where.collection_id = collection;
    if (edition) where.edition_id = edition;
    if (book) where.book_id = book;

    const [total, results] = await prisma.$transaction([
      prisma.hadith.count({ where }),
      prisma.hadith.findMany({ where, skip, take: limit, include: { translations: true } })
    ]);

    res.json({
      results, page, limit, total,
      hasNext: skip + results.length < total,
      hasPrevious: page > 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

publicRouter.get('/versions', async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query.page as string, req.query.limit as string);
    const [total, results] = await prisma.$transaction([
      prisma.importJob.count({ where: { status: 'success' } }),
      prisma.importJob.findMany({ where: { status: 'success' }, skip, take: limit, orderBy: { import_date: 'desc' } })
    ]);
    res.json({
      results, page, limit, total,
      hasNext: skip + results.length < total,
      hasPrevious: page > 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});
