"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { persen, rupiah, tanggal } from "@/lib/format";

const axis = { fontSize: 12, fill: "#4A5B6B" };

/** Grafik harga per satuan dasar (Detail Bahan). Tampil bila ada 2 titik atau lebih. */
export function PriceChart({ points, satuan }: { points: { tanggal: string; harga: number }[]; satuan: string }) {
  return (
    <div className="h-56 w-full" role="img" aria-label={`Grafik harga per ${satuan}, ${points.length} catatan`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#DDE6EC" vertical={false} />
          <XAxis dataKey="tanggal" tickFormatter={(v) => tanggal(v).slice(0, -5)} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v) => rupiah(v)} tick={axis} tickLine={false} axisLine={false} width={64} domain={["auto", "auto"]} />
          <Tooltip
            formatter={(v) => [`${rupiah(Number(v), { detail: true })} / ${satuan}`, "Harga"]}
            labelFormatter={(l) => tanggal(String(l))}
            contentStyle={{ borderRadius: 8, borderColor: "#DDE6EC", fontSize: 13 }}
          />
          <Line type="stepAfter" dataKey="harga" stroke="#0E7C86" strokeWidth={2.5} dot={{ r: 4, fill: "#0E7C86" }} activeDot={{ r: 6 }} />
        </LineChart>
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
          <CartesianGrid stroke="#DDE6EC" vertical={false} />
          <XAxis dataKey="waktu" tickFormatter={(v) => tanggal(v).slice(0, -5)} tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v) => `${v}%`} tick={axis} tickLine={false} axisLine={false} width={44} />
          <ReferenceLine y={target} stroke="#F2B84B" strokeWidth={2} strokeDasharray="6 4" label={{ value: "target", fill: "#B7791F", fontSize: 11, position: "insideTopRight" }} />
          <ReferenceLine y={0} stroke="#C73E3E" strokeOpacity={0.5} />
          <Tooltip
            formatter={(v, name) => (name === "margin" ? [persen(Number(v)), "Margin"] : [rupiah(Number(v)), "HPP"])}
            labelFormatter={(l) => tanggal(String(l))}
            contentStyle={{ borderRadius: 8, borderColor: "#DDE6EC", fontSize: 13 }}
          />
          <Line type="stepAfter" dataKey="margin" stroke="#0B2A43" strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
