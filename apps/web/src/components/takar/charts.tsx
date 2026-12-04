"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { persen, rupiah, tanggal } from "@/lib/format";
import { useTema } from "@/lib/tema";

/** Warna grafik mengikuti mode terang/gelap (SVG Recharts tidak membaca variabel CSS). */
function useWarna() {
  const { gelap } = useTema();
  const w = gelap
    ? { teks2: "#9DB2C3", garis: "#233B4D", kuat: "#EEF5FA", arus: "#2BB3BD", rugi: "#F27A7A", tipis: "#E3A646", latar: "#10222F" }
    : { teks2: "#4A5B6B", garis: "#DDE6EC", kuat: "#0B2A43", arus: "#0E7C86", rugi: "#C73E3E", tipis: "#B7791F", latar: "#FFFFFF" };
  return {
    ...w,
    axis: { fontSize: 12, fill: w.teks2 },
    tip: { borderRadius: 12, border: `1px solid ${w.garis}`, background: w.latar, color: w.kuat, fontSize: 13, boxShadow: "0 12px 24px -12px rgba(0,0,0,.35)" },
  };
}

/** Grafik harga per satuan dasar (Detail Bahan). Tampil bila ada 2 titik atau lebih. */
export function PriceChart({ points, satuan }: { points: { tanggal: string; harga: number }[]; satuan: string }) {
  const { axis, tip, ...c } = useWarna();
  return (
    <div className="h-56 w-full" role="img" aria-label={`Grafik harga per ${satuan}, ${points.length} catatan`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="harga-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={c.arus} stopOpacity={0.28} />
              <stop offset="1" stopColor={c.arus} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={c.garis} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="tanggal" tickFormatter={(v) => tanggal(v).slice(0, -5)} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v) => rupiah(v)} tick={axis} tickLine={false} axisLine={false} width={64} domain={["auto", "auto"]} />
          <Tooltip
            formatter={(v) => [`${rupiah(Number(v), { detail: true })} / ${satuan}`, "Harga"]}
            labelFormatter={(l) => tanggal(String(l))}
            contentStyle={tip}
          />
          <Area type="stepAfter" dataKey="harga" stroke={c.arus} strokeWidth={2.5} fill="url(#harga-fill)" dot={{ r: 4, fill: c.latar, stroke: c.arus, strokeWidth: 2 }} activeDot={{ r: 6 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tren margin produk dari hpp_riwayat dengan garis emas target. */
export function MarginTrendChart({ points, target }: { points: { waktu: string; margin: number; hpp: number }[]; target: number }) {
  const { axis, tip, ...c } = useWarna();
  return (
    <div className="h-60 w-full" role="img" aria-label={`Grafik tren margin, ${points.length} titik`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={c.garis} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="waktu" tickFormatter={(v) => tanggal(v).slice(0, -5)} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v) => `${v}%`} tick={axis} tickLine={false} axisLine={false} width={44} />
          <ReferenceLine y={target} stroke="#F2B84B" strokeWidth={2} strokeDasharray="6 4" label={{ value: "target", fill: c.tipis, fontSize: 11, position: "insideTopRight" }} />
          <ReferenceLine y={0} stroke={c.rugi} strokeOpacity={0.5} />
          <Tooltip
            formatter={(v, name) => (name === "margin" ? [persen(Number(v)), "Margin"] : [rupiah(Number(v)), "HPP"])}
            labelFormatter={(l) => tanggal(String(l))}
            contentStyle={tip}
          />
          <Line type="stepAfter" dataKey="margin" stroke={c.kuat} strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Kontribusi laba kotor per produk pada periode insight (Dashboard). */
export function ProfitBarChart({ rows }: { rows: { nama: string; laba: number; jumlah: number }[] }) {
  const { axis, tip, ...c } = useWarna();
  const data = [...rows].sort((a, b) => b.laba - a.laba).slice(0, 6);
  const h = Math.max(160, data.length * 44 + 24);
  return (
    <div className="w-full" style={{ height: h }} role="img" aria-label={`Grafik laba kotor per produk, ${data.length} produk`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 84, bottom: 4, left: 0 }} barCategoryGap={10}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="nama" tick={{ ...axis, fill: c.kuat }} tickLine={false} axisLine={false} width={112} />
          <ReferenceLine x={0} stroke={c.teks2} strokeOpacity={0.4} />
          <Tooltip
            cursor={{ fill: "rgba(14,124,134,.06)" }}
            formatter={(v, _n, item) => [`${rupiah(Number(v))} · ${(item?.payload as { jumlah: number }).jumlah} terjual`, "Laba kotor"]}
            contentStyle={tip}
          />
          <Bar dataKey="laba" radius={[0, 8, 8, 0]} maxBarSize={26} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.nama} fill={d.laba < 0 ? c.rugi : c.arus} />
            ))}
            <LabelList dataKey="laba" position="right" formatter={(v) => rupiah(Number(v))} style={{ fontSize: 12, fontWeight: 600, fill: c.kuat }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
