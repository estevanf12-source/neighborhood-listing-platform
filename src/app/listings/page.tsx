import ListingsFeed from "@/components/ListingsFeed";

export const metadata = { title: "Listings | Neighborhood Listing Platform" };

export default function ListingsPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="mb-2 text-3xl font-bold text-gray-900">Approved listings</h1>
      <p className="mb-8 text-gray-700">Live from Supabase. Only approved listings and active sponsors appear.</p>
      <ListingsFeed />
    </main>
  );
}
