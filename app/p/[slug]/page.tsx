import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OrderForm from "./OrderForm";

export interface Offer {
  id: string;
  page_id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  unit_price: number;
  old_price: number | null;
  delivery_fee: number;
  badge_text: string | null;
}

async function getOfferBySlug(slug: string): Promise<Offer | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  const headers: Record<string, string> = { apikey: key };
  if (key.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${key}`;
  }

  const res = await fetch(
    `${url}/rest/v1/offers?slug=eq.${encodeURIComponent(slug)}&is_active=eq.true&select=*&limit=1`,
    {
      headers,
      cache: "no-store",
    }
  );

  if (!res.ok) return null;

  const data: Offer[] = await res.json();
  return data[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const offer = await getOfferBySlug(slug);

  if (!offer) {
    return { title: "العرض غير متوفر | darjaclose" };
  }

  return {
    title: `${offer.title} — طلب سريع`,
    description: offer.subtitle ?? "الدفع عند الاستلام — توصيل 58 ولاية",
    openGraph: {
      title: offer.title,
      description: offer.subtitle ?? "اطلب الآن والدفع عند الاستلام",
      images: offer.image_url ? [offer.image_url] : [],
    },
  };
}

export default async function BridgeOfferPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const offer = await getOfferBySlug(slug);

  if (!offer) {
    notFound();
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#09090b] text-zinc-50 flex flex-col items-center px-4 py-6 antialiased selection:bg-emerald-500/30"
    >
      {/* Top Trust Bar */}
      <div className="w-full max-w-md flex items-center justify-between text-xs text-zinc-400 mb-4">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          متوفر في المخزون
        </span>
        <span>توصيل 58 ولاية • الدفع عند الاستلام</span>
      </div>

      <main className="w-full max-w-md space-y-4">
        {/* Product Card */}
        <section className="rounded-2xl overflow-hidden bg-zinc-900/75 backdrop-blur-xl border border-white/10">
          {offer.image_url && (
            <div className="relative aspect-[16/10] bg-zinc-900 overflow-hidden">
              <img
                src={offer.image_url}
                alt={offer.title}
                className="w-full h-full object-cover"
              />
              {offer.badge_text && (
                <span className="absolute top-3 right-3 bg-zinc-950/80 backdrop-blur-md border border-white/10 text-emerald-400 text-xs font-bold px-3 py-1 rounded-full">
                  {offer.badge_text}
                </span>
              )}
            </div>
          )}

          <div className="p-5 space-y-3">
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white leading-snug">
                {offer.title}
              </h1>
              {offer.subtitle && (
                <p className="text-sm text-zinc-400 mt-1 leading-relaxed">
                  {offer.subtitle}
                </p>
              )}
            </div>

            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-2xl font-extrabold text-emerald-400 tabular-nums">
                {offer.unit_price.toLocaleString("en-US")} دج
              </span>
              {offer.old_price && offer.old_price > offer.unit_price && (
                <span className="text-sm text-zinc-500 line-through tabular-nums">
                  {offer.old_price.toLocaleString("en-US")} دج
                </span>
              )}
            </div>

            <ul className="grid grid-cols-3 gap-2 pt-3 border-t border-white/5 text-center text-xs text-zinc-300">
              <li className="bg-white/[0.03] rounded-lg py-2 px-1">فحص قبل الدفع</li>
              <li className="bg-white/[0.03] rounded-lg py-2 px-1">توصيل سريع</li>
              <li className="bg-white/[0.03] rounded-lg py-2 px-1">ضمان الاستبدال</li>
            </ul>
          </div>
        </section>

        {/* Interactive COD Checkout Form */}
        <OrderForm offer={offer} />

        <footer className="text-center text-[11px] text-zinc-500 pb-4">
          Powered by <span className="text-zinc-300 font-semibold">darjaclose</span>
        </footer>
      </main>
    </div>
  );
}
