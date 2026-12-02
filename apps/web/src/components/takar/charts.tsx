"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { persen, rupiah, tanggal } from "@/lib/format";

const axis = { fontSize: 12, fill: "#4A5B6B" };
const tip = { borderRadius: 12, border: "1px solid #DDE6EC", fontSize: 13, boxShadow: "0 12px 24px -12px rgba(11,42,67,.25)" };

/** Grafik harga per satuan dasar (Detail Bahan). Tampil bila ada 2 titik atau lebih. */
export function PriceChart({ points, satuan }: { points: { tanggal: string; harga: number }[]; satuan: string }) {
  return (
    <div className="h-56 w-full" role="img" aria-label={`Grafik harga per ${satuan}, ${points.length} catatan`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="harga-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0E7C86" stopOpacity={0.28} />
              <stop offset="1" stopColor="#0E7C86" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#DDE6EC" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="tanggal" tickFormatter={(v) => tanggal(v).slice(0, -5)} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v) => rupiah(v)} tick={axis} tickLine={false} axisLine={false} width={64} domain={["auto", "auto"]} />
          <Tooltip
            formatter={(v) => [`${rupiah(Number(v), { detail: true })} / ${satuan}`, "Harga"]}
            labelFormatter={(l) => tanggal(String(l))}
            contentStyle={tip}
          />
          <Area type="stepAfter" dataKey="harga" stroke="#0E7C86" strokeWidth={2.5} fill="url(#harga-fill)" dot={{ r: 4, fill: "#fff", stroke: "#0E7C86", strokeWidth: 2 }} activeDot={{ r: 6 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tren margin produk dari hpp_riwayat dengan garis emas target. */
export function MarginTrendChart({ points, target }: { points: { waktu: string; margin: number; hpp: number }[]; target: number }) {
  return (
    <div className="h-60 w-full" role="img" aria-label={`Grafik tren margin, ${points.length} titik`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#DDE6EC" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="waktu" tickFormatter={(v) => tanggal(v).slice(0, -5)} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v) => `${v}%`} tick={axis} tickLine={false} axisLine={false} width={44} />
          <ReferenceLine y={target} stroke="#F2B84B" strokeWidth={2} strokeDasharray="6 4" label={{ value: "target", fill: "#B7791F", fontSize: 11, position: "insideTopRight" }} />
          <ReferenceLine y={0} stroke="#C73E3E" strokeOpacity={0.5} />
          <Tooltip
            formatter={(v, name) => (name === "margin" ? [persen(Number(v)), "Margin"] : [rupiah(Number(v)), "HPP"])}
            labelFormatter={(l) => tanggal(String(l))}
            contentStyle={tip}
          />
          <Line type="stepAfter" dataKey="margin" stroke="#0B2A43" strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Kontribusi laba kotor per produk pada periode insight (Dashboard). */
export function ProfitBarChart({ rows }: { rows: { nama: string; laba: number; jumlah: number }[] }) {
  const data = [...rows].sort((a, b) => b.laba - a.laba).slice(0, 6);
  const h = Math.max(160, data.length * 44 + 24);
  return (
    <div className="w-full" style={{ height: h }} role="img" aria-label={`Grafik laba kotor per produk, ${data.length} produk`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 84, bottom: 4, left: 0 }} barCategoryGap={10}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="nama" tick={{ ...axis, fill: "#0B2A43" }} tickLine={false} axisLine={false} width={112} />
          <ReferenceLine x={0} stroke="#4A5B6B" strokeOpacity={0.4} />
          <Tooltip
            cursor={{ fill: "rgba(14,124,134,.06)" }}
            formatter={(v, _n, item) => [`${rupiah(Number(v))} · ${(item?.payload as { jumlah: number }).jumlah} terjual`, "Laba kotor"]}
            contentStyle={tip}
          />
          <Bar dataKey="laba" radius={[0, 8, 8, 0]} maxBarSize={26} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.nama} fill={d.laba < 0 ? "#C73E3E" : "#0E7C86"} />
            ))}
            <LabelList dataKey="laba" position="right" formatter={(v) => rupiah(Number(v))} style={{ fontSize: 12, fontWeight: 600, fill: "#0B2A43" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
