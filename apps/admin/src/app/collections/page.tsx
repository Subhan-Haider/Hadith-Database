import { prisma } from '@hadith-db/db';

export default async function CollectionsPage() {
  const collections = await prisma.collection.findMany({
    include: {
      _count: {
        select: { hadiths: true }
      }
    },
    orderBy: {
      name_en: 'asc'
    }
  });

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">

      <main className="py-10">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold leading-tight text-gray-900">Collections</h1>
          </div>
          
          <div className="bg-white shadow overflow-hidden sm:rounded-md border border-gray-200">
            <ul className="divide-y divide-gray-200">
              {collections.map((collection) => (
                <li key={collection.id}>
                  <div className="block hover:bg-gray-50 px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-emerald-600 truncate">{collection.name_en}</p>
                      <div className="ml-2 flex-shrink-0 flex">
                        <p className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">Verified</p>
                      </div>
                    </div>
                    <div className="mt-2 sm:flex sm:justify-between">
                      <div className="sm:flex">
                        <p className="flex items-center text-sm text-gray-500">
                          {collection._count.hadiths.toLocaleString()} Hadiths
                        </p>
                      </div>
                      <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                        <p>
                          {collection.name_ar}
                        </p>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
              {collections.length === 0 && (
                <li>
                  <div className="px-4 py-8 text-center text-gray-500">
                    No collections found in the database.
                  </div>
                </li>
              )}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
