import { prisma } from '@hadith-db/db';
import Link from 'next/link';

export default async function HadithDetailPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const hadith = await prisma.hadith.findUnique({
    where: { id },
    include: {
      collection: true,
      book: true,
      chapter: true,
      edition: true,
      translations: {
        include: {
          edition: true
        }
      }
    }
  });

  if (!hadith) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-4 text-red-500">Hadith not found</h1>
        <Link href="/hadiths" className="text-blue-500 hover:underline">
          &larr; Back to Explorer
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <Link href="/hadiths" className="text-blue-500 hover:underline">
          &larr; Back to Explorer
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow-md p-8 mb-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              {hadith.collection.name} - Hadith {hadith.hadith_number}
            </h1>
            <p className="text-gray-600 mt-2">
              <strong>Book:</strong> {hadith.book.title} ({hadith.book.book_number})
            </p>
            <p className="text-gray-600">
              <strong>Chapter:</strong> {hadith.chapter.title} ({hadith.chapter.chapter_number})
            </p>
          </div>
          <div className="text-right">
            {hadith.grade && (
              <span className="inline-block bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-semibold">
                Grade: {hadith.grade}
              </span>
            )}
            <p className="text-sm text-gray-500 mt-2">
              ID: {hadith.id}
            </p>
          </div>
        </div>

        {hadith.narrator && (
          <div className="mb-6 p-4 bg-gray-50 rounded-md border border-gray-200">
            <h3 className="font-semibold text-gray-700">Narrator</h3>
            <p className="text-gray-800">{hadith.narrator}</p>
          </div>
        )}

        {hadith.text_ar ? (
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4 text-gray-700">Arabic Text</h2>
            <div className="p-6 bg-amber-50 rounded-lg border border-amber-200">
              <p className="text-2xl leading-loose text-right" dir="rtl" style={{ fontFamily: 'var(--font-amiri), serif' }}>
                {hadith.text_ar}
              </p>
            </div>
          </div>
        ) : null}

        <div>
          <h2 className="text-xl font-semibold mb-4 text-gray-700">Translations ({hadith.translations.length})</h2>
          {hadith.translations.length === 0 ? (
            <p className="text-gray-500 italic">No translations available for this Hadith.</p>
          ) : (
            <div className="space-y-6">
              {hadith.translations.map((translation) => (
                <div key={translation.id} className="p-6 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-semibold text-gray-700 capitalize">
                      {translation.language} Translation
                    </h3>
                    <span className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">
                      Edition: {translation.edition.name}
                    </span>
                  </div>
                  <p className="text-gray-800 whitespace-pre-wrap">{translation.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
