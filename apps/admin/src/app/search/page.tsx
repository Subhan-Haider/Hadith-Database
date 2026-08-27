import { prisma } from '@hadith-db/db';
import Link from 'next/link';

export default async function SearchPage(props: {
  searchParams: Promise<{ q?: string; lang?: string }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.q || '';
  const lang = searchParams?.lang || 'all';

  let results: unknown[] = [];
  let error = null;

  if (query) {
    try {
      const queryNum = !isNaN(Number(query)) && query.trim() !== '' ? Number(query) : null;
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const orConditions: any[] = [];
      if (queryNum !== null) {
        orConditions.push({ hadith_number: queryNum });
      }

      if (lang === 'ar') {
        orConditions.push({ text_ar: { contains: query } });
      } else if (lang === 'all') {
        orConditions.push({ text_ar: { contains: query } });
        orConditions.push({
          translations: {
            some: {
              text: {
                contains: query,
              }
            }
          }
        });
      } else {
        orConditions.push({
          translations: {
            some: {
              language: lang,
              text: {
                contains: query,
              }
            }
          }
        });
      }

      results = await prisma.hadith.findMany({
        where: {
          OR: orConditions,
        },
        include: {
          collection: true,
          book: true,
        },
        take: 50,
      });
    } catch (e: unknown) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold mb-8 text-gray-800">Search Hadiths</h1>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-8">
        <form className="flex gap-4 items-end">
          <div className="flex-1">
            <label htmlFor="q" className="block text-sm font-medium text-gray-700 mb-1">
              Search Query
            </label>
            <input
              type="text"
              name="q"
              id="q"
              defaultValue={query}
              placeholder="Search in Arabic or translations..."
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <div className="w-48">
            <label htmlFor="lang" className="block text-sm font-medium text-gray-700 mb-1">
              Language
            </label>
            <select
              name="lang"
              id="lang"
              defaultValue={lang}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 outline-none"
            >
              <option value="all">All Languages</option>
              <option value="ar">Arabic (Original)</option>
              <option value="en">English</option>
              <option value="ur">Urdu</option>
              <option value="bn">Bengali</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium"
          >
            Search
          </button>
        </form>
      </div>

      {query && (
        <div className="mb-4 text-gray-600">
          Showing up to 50 results for <strong>&quot;{query}&quot;</strong>
        </div>
      )}

      {error && (
        <div className="p-4 mb-8 bg-red-50 text-red-700 rounded-md border border-red-200">
          Error: {error}
        </div>
      )}

      {query && results.length === 0 && !error && (
        <div className="p-8 text-center bg-gray-50 rounded-lg border border-gray-200 text-gray-500">
          No hadiths found matching your search query.
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-4">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {results.map((hadith: any) => (
            <Link 
              href={`/hadiths/${hadith.id}`} 
              key={hadith.id}
              className="block bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow"
            >
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded">
                    {hadith.collection?.name || 'Unknown Collection'}
                  </span>
                  <span className="text-sm text-gray-500">
                    Book {hadith.book?.book_number}, Hadith {hadith.hadith_number}
                  </span>
                </div>
                {hadith.grade && (
                  <span className="text-xs bg-green-50 text-green-700 px-2 py-1 rounded border border-green-200">
                    {hadith.grade}
                  </span>
                )}
              </div>
              
              <div className="mt-4">
                <p 
                  className="text-lg text-right mb-3 text-gray-800" 
                  dir="rtl" 
                  style={{ fontFamily: 'var(--font-amiri), serif' }}
                >
                  {hadith.text_ar ? (
                    hadith.text_ar.length > 300 
                      ? `${hadith.text_ar.substring(0, 300)}...` 
                      : hadith.text_ar
                  ) : 'No Arabic text'}
                </p>
                
                {/* For full search we could ideally highlight matched translation text, 
                    but for now we just link to detail page */}
                <p className="text-sm text-blue-600 mt-2">
                  View full hadith and translations &rarr;
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
