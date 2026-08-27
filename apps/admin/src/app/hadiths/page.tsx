import Link from 'next/link';
import { prisma } from '@hadith-db/db';

export default async function HadithsPage(props: { searchParams: Promise<{ page?: string; collection?: string }> }) {
  const searchParams = await props.searchParams;
  const page = parseInt(searchParams?.page || '1') || 1;
  const collectionFilter = searchParams?.collection;
  const limit = 50;
  const skip = (page - 1) * limit;

  const whereClause = collectionFilter ? { collection: { slug: collectionFilter } } : {};

  const [hadiths, total, collections] = await Promise.all([
    prisma.hadith.findMany({
      where: whereClause,
      include: {
        collection: true,
      },
      orderBy: [
        { collection_id: 'asc' },
        { hadith_number: 'asc' },
      ],
      skip,
      take: limit,
    }),
    prisma.hadith.count({ where: whereClause }),
    prisma.collection.findMany({ orderBy: { name_en: 'asc' } }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      <main className="py-10">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold leading-tight text-gray-900">All Hadiths</h1>
            
            <form className="flex space-x-4" method="GET">
              <select 
                name="collection"
                defaultValue={collectionFilter || ''}
                className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm rounded-md"
              >
                <option value="">All Collections</option>
                {collections.map(c => (
                  <option key={c.id} value={c.slug}>{c.name_en}</option>
                ))}
              </select>
              <button 
                type="submit" 
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-emerald-600 hover:bg-emerald-700"
              >
                Filter
              </button>
            </form>
          </div>
          
          <div className="bg-white shadow overflow-hidden sm:rounded-md border border-gray-200">
            <ul className="divide-y divide-gray-200">
              {hadiths.map((hadith) => (
                <li key={hadith.id}>
                  <Link href={`/hadiths/${hadith.id}`} className="block hover:bg-gray-50 px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-emerald-600 truncate">
                        {hadith.collection.name_en} - Hadith {hadith.hadith_number}
                      </p>
                      <div className="ml-2 flex-shrink-0 flex">
                        {hadith.grade && (
                          <p className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                            {hadith.grade}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 text-right">
                      <p className="text-xl text-gray-900 leading-relaxed font-arabic" dir="rtl">
                        {hadith.text_ar && hadith.text_ar.substring(0, 150)}...
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
              {hadiths.length === 0 && (
                <li>
                  <div className="px-4 py-8 text-center text-gray-500">
                    No hadiths found.
                  </div>
                </li>
              )}
            </ul>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                <div className="flex-1 flex justify-between sm:hidden">
                  {page > 1 && (
                    <Link href={`/hadiths?page=${page - 1}${collectionFilter ? `&collection=${collectionFilter}` : ''}`} className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50">
                      Previous
                    </Link>
                  )}
                  {page < totalPages && (
                    <Link href={`/hadiths?page=${page + 1}${collectionFilter ? `&collection=${collectionFilter}` : ''}`} className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50">
                      Next
                    </Link>
                  )}
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Showing <span className="font-medium">{skip + 1}</span> to <span className="font-medium">{Math.min(skip + limit, total)}</span> of <span className="font-medium">{total}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                      {page > 1 && (
                        <Link href={`/hadiths?page=${page - 1}${collectionFilter ? `&collection=${collectionFilter}` : ''}`} className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50">
                          Previous
                        </Link>
                      )}
                      <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                        Page {page} of {totalPages}
                      </span>
                      {page < totalPages && (
                        <Link href={`/hadiths?page=${page + 1}${collectionFilter ? `&collection=${collectionFilter}` : ''}`} className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50">
                          Next
                        </Link>
                      )}
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
