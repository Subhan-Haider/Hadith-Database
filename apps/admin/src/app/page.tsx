import { prisma } from '@hadith-db/db';

export default async function Dashboard() {
  const totalCollections = await prisma.collection.count();
  const totalHadiths = await prisma.hadith.count();

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">

      <main className="py-10">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold leading-tight text-gray-900 mb-8">Dashboard Overview</h1>
          
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {/* Stats Cards */}
            <div className="bg-white overflow-hidden shadow rounded-lg border border-gray-200">
              <div className="px-4 py-5 sm:p-6">
                <dt className="text-sm font-medium text-gray-500 truncate">Total Collections</dt>
                <dd className="mt-1 text-3xl font-semibold text-gray-900">{totalCollections}</dd>
              </div>
            </div>
            
            <div className="bg-white overflow-hidden shadow rounded-lg border border-gray-200">
              <div className="px-4 py-5 sm:p-6">
                <dt className="text-sm font-medium text-gray-500 truncate">Total Hadiths</dt>
                <dd className="mt-1 text-3xl font-semibold text-gray-900">{totalHadiths.toLocaleString()}</dd>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg border border-gray-200">
              <div className="px-4 py-5 sm:p-6">
                <dt className="text-sm font-medium text-gray-500 truncate">System Health</dt>
                <dd className="mt-1 text-3xl font-semibold text-emerald-600">Online</dd>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
