import { prisma } from '@hadith-db/db';

export default async function ImportsPage() {
  const jobs = await prisma.importJob.findMany({
    orderBy: {
      import_date: 'desc'
    },
    take: 10
  });

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">

      <main className="py-10">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold leading-tight text-gray-900">Import Jobs</h1>
          </div>
          
          <div className="bg-white shadow overflow-hidden sm:rounded-md border border-gray-200">
            <ul className="divide-y divide-gray-200">
              {jobs.map((job) => (
                <li key={job.id}>
                  <div className="block hover:bg-gray-50 px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-emerald-600 truncate">{job.source}</p>
                      <div className="ml-2 flex-shrink-0 flex">
                        <p className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          job.status === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {job.status}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 sm:flex sm:justify-between">
                      <div className="sm:flex">
                        <p className="flex items-center text-sm text-gray-500">
                          {job.record_count?.toLocaleString() ?? 0} records processed
                        </p>
                      </div>
                      <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                        <p>
                          Completed at {new Date(job.import_date).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
              {jobs.length === 0 && (
                <li>
                  <div className="px-4 py-8 text-center text-gray-500">
                    No import jobs have been run yet.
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
