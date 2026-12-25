"use client";

import { useState, type FormEvent } from "react";
import type { Offer } from "./page";

const WILAYAS = [
  "01 - أدرار", "02 - الشلف", "03 - الأغواط", "04 - أم البواقي", "05 - باتنة",
  "06 - بجاية", "07 - بسكرة", "08 - بشار", "09 - البليدة", "10 - البويرة",
  "11 - تمنراست", "12 - تبسة", "13 - تلمسان", "14 - تيارت", "15 - تيزي وزو",
  "16 - الجزائر", "17 - الجلفة", "18 - جيجل", "19 - سطيف", "20 - سعيدة",
  "21 - سكيكدة", "22 - سيدي بلعباس", "23 - عنابة", "24 - قالمة", "25 - قسنطينة",
  "26 - المدية", "27 - مستغانم", "28 - المسيلة", "29 - معسكر", "30 - ورقلة",
  "31 - وهران", "32 - البيض", "33 - إليزي", "34 - برج بوعريريج", "35 - بومرداس",
  "36 - الطارف", "37 - تندوف", "38 - تيسمسيلت", "39 - الوادي", "40 - خنشلة",
  "41 - سوق أهراس", "42 - تيبازة", "43 - ميلة", "44 - عين الدفلى", "45 - النعامة",
  "46 - عين تموشنت", "47 - غرداية", "48 - غليزان", "49 - تيميمون", "50 - برج باجي مختار",
  "51 - أولاد جلال", "52 - بني عباس", "53 - عين صالح", "54 - عين قزام", "55 - تقرت",
  "56 - جانت", "57 - المغير", "58 - المنيعة",
];

export default function OrderForm({ offer }: { offer: Offer }) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [wilaya, setWilaya] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");

  // Derived directly during render (no extra state/useEffect)
  const totalPrice = quantity * offer.unit_price + offer.delivery_fee;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setStatus("idle");

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      apikey: key ?? "",
      Prefer: "return=minimal",
    };

    if (key?.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${key}`;
    }

    try {
      const res = await fetch(`${url}/rest/v1/orders`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          offer_id: offer.id,
          page_id: offer.page_id,
          full_name: fullName.trim(),
          phone: phone.trim(),
          wilaya,
          quantity,
          total_price: totalPrice,
          source: "darjaclose_ig_dm",
        }),
      });

      if (!res.ok) throw new Error("Order insert failed");

      setStatus("success");
      setFullName("");
      setPhone("");
      setWilaya("");
      setQuantity(1);
    } catch {
      setStatus("error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl p-5 bg-zinc-900/75 backdrop-blur-xl border border-white/10">
      <h2 className="text-base font-bold text-white mb-4">
        أكمل طلبك في 20 ثانية
      </h2>

      {status === "success" ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-5 text-center space-y-2">
          <div className="text-emerald-400 font-extrabold text-base">
            تم استلام طلبك بنجاح!
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            سيتصل بك فريقنا قريباً لتأكيد العنوان وإرسال الطلب.
          </p>
          <button
            type="button"
            onClick={() => setStatus("idle")}
            className="mt-2 inline-block text-xs font-semibold text-emerald-400 underline underline-offset-4 active:scale-95 transition-transform"
          >
            إرسال طلب آخر
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="fullName" className="block text-xs font-semibold text-zinc-400 mb-1.5">
              الاسم الكامل
            </label>
            <input
              id="fullName"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: أمين بن علي"
              className="w-full rounded-xl bg-zinc-950/80 border border-white/10 px-3.5 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div>
            <label htmlFor="phone" className="block text-xs font-semibold text-zinc-400 mb-1.5">
              رقم الهاتف
            </label>
            <input
              id="phone"
              type="tel"
              required
              minLength={9}
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="05 / 06 / 07 XX XX XX XX"
              className="w-full text-right rounded-xl bg-zinc-950/80 border border-white/10 px-3.5 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="wilaya" className="block text-xs font-semibold text-zinc-400 mb-1.5">
                الولاية
              </label>
              <select
                id="wilaya"
                required
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                className="w-full rounded-xl bg-zinc-950/80 border border-white/10 px-3 py-3 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="" disabled>اختر الولاية</option>
                {WILAYAS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                الكمية
              </label>
              <div className="flex items-center justify-between rounded-xl bg-zinc-950/80 border border-white/10 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 active:scale-95 transition-transform text-white font-bold"
                  aria-label="تقليل الكمية"
                >
                  −
                </button>
                <span className="text-sm font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 active:scale-95 transition-transform text-white font-bold"
                  aria-label="زيادة الكمية"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Total Breakdown */}
          <div className="rounded-xl bg-white/[0.03] border border-white/5 p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between text-zinc-400">
              <span>التوصيل</span>
              <span className="tabular-nums">
                {offer.delivery_fee === 0 ? "مجاني" : `${offer.delivery_fee.toLocaleString("en-US")} دج`}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm pt-1 border-t border-white/5">
              <span className="text-zinc-300 font-semibold">المجموع الإجمالي</span>
              <span className="font-extrabold text-white text-base tabular-nums">
                {totalPrice.toLocaleString("en-US")} دج
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 active:scale-[0.97] transition-all text-zinc-950 font-extrabold py-3.5 text-sm shadow-lg shadow-emerald-500/15"
          >
            {submitting ? "جاري تسجيل الطلب..." : "تأكيد الطلب الآن — الدفع عند الاستلام"}
          </button>

          {status === "error" && (
            <p className="text-center text-xs font-semibold text-rose-400 pt-1">
              تعذر إرسال الطلب مؤقتاً، تأكد من رقم الهاتف وحاول مجدداً.
            </p>
          )}
        </form>
      )}
    </section>
  );
}
