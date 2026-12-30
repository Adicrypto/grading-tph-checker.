import { useMemo, useState } from 'react';
import { Download, Users, Blocks, FileText, CalendarDays, MapPin } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

type Category = 'Mentah' | 'Matang' | 'Lewat matang' | 'Busuk' | 'Tangkai panjang';

type RecordItem = {
  id: string;
  checker: string;
  harvester: string;
  date: string;
  afdeling: string;
  block: string;
  tph: string;
  counts: Record<Category, number>;
  total: number;
  time?: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
};

const CATS: Category[] = [
  'Mentah', 'Matang', 'Lewat matang', 'Busuk', 'Tangkai panjang'
];

type Props = {
  records: RecordItem[];
  checker: string;
  afdelings: string[];
};

export default function Reports({ records, checker, afdelings }: Props) {
  const [mode, setMode] = useState<'harvester' | 'block'>('harvester');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [afdeling, setAfdeling] = useState('Semua');

  const filtered = useMemo(() => records.filter(r =>
    r.checker === checker &&
    (!date || r.date === date) &&
    (afdeling === 'Semua' || r.afdeling === afdeling)
  ), [records, checker, date, afdeling]);

  const grouped = useMemo(() => {
    const map = new Map<string, {
      name: string;
      tph: number;
      total: number;
      counts: Record<Category, number>;
    }>();

    filtered.forEach(r => {
      const name = mode === 'harvester'
        ? r.harvester
        : `${r.afdeling} / ${r.block}`;

      const old = map.get(name) || {
        name,
        tph: 0,
        total: 0,
        counts: {
          Mentah: 0,
          Matang: 0,
          'Lewat matang': 0,
          Busuk: 0,
          'Tangkai panjang': 0
        }
      };

      old.tph += 1;
      old.total += r.total;
      CATS.forEach(c => old.counts[c] += Number(r.counts?.[c] || 0));
      map.set(name, old);
    });

    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [filtered, mode]);

  const grand = useMemo(() => grouped.reduce((a, r) => {
    a.tph += r.tph;
    a.total += r.total;
    CATS.forEach(c => a.counts[c] += r.counts[c]);
    return a;
  }, {
    tph: 0,
    total: 0,
    counts: {
      Mentah: 0,
      Matang: 0,
      'Lewat matang': 0,
      Busuk: 0,
      'Tangkai panjang': 0
    } as Record<Category, number>
  }), [grouped]);


  const savePDF = async (doc: jsPDF, filename: string) => {
    try {
      const base64 = doc.output('datauristring').split(',')[1];
      const saved = await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory: Directory.Cache
      });
      await Share.share({
        title: filename,
        text: 'Laporan Grading TPH',
        url: saved.uri,
        dialogTitle: 'Simpan atau bagikan PDF'
      });
    } catch (error) {
      console.error('Gagal menyimpan PDF:', error);
      alert('PDF gagal disimpan: ' + String(error));
    }
  };

  const exportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    const title = mode === 'harvester' ? 'REKAP PER PEMANEN' : 'REKAP PER BLOK';

    doc.setFontSize(16);
    doc.text('GRADING TPH CHECKER', 14, 15);
    doc.setFontSize(12);
    doc.text(title, 14, 23);
    doc.setFontSize(9);
    doc.text(`Checker: ${checker} | Tanggal: ${date || 'Semua tanggal'} | Afdeling: ${afdeling}`, 14, 30);

    autoTable(doc, {
      startY: 36,
      head: [[
        mode === 'harvester' ? 'Nama Pemanen' : 'Afdeling / Blok',
        'Jumlah TPH',
        'Total Janjang',
        ...CATS
      ]],
      body: [
        ...grouped.map(r => [
          r.name, r.tph, r.total,
          ...CATS.map(c => r.counts[c])
        ]),
        [
          'TOTAL',
          grand.tph,
          grand.total,
          ...CATS.map(c => grand.counts[c])
        ]
      ],
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [21, 54, 91] },
      footStyles: { fillColor: [22, 131, 78] }
    });

    void savePDF(doc, `rekap-${mode}-${date || 'semua'}-${checker}.pdf`);
  };

  const exportGPSPDF = () => {
    const gpsRecords = filtered.filter(r =>
      typeof r.lat === 'number' && typeof r.lng === 'number'
    );

    if (gpsRecords.length === 0) {
      alert('Tidak ada data GPS pada filter ini.');
      return;
    }

    const doc = new jsPDF({ orientation: 'landscape' });

    doc.setFontSize(16);
    doc.text('GRADING TPH CHECKER', 14, 15);
    doc.setFontSize(12);
    doc.text('LAPORAN LOKASI GPS TPH', 14, 23);
    doc.setFontSize(9);
    doc.text(
      `Checker: ${checker} | Tanggal: ${date || 'Semua tanggal'} | Afdeling: ${afdeling}`,
      14, 30
    );

    autoTable(doc, {
      startY: 36,
      head: [[
        'No', 'Tanggal', 'Jam', 'Afdeling', 'Blok',
        'TPH', 'Pemanen', 'Janjang', 'Latitude',
        'Longitude', 'Akurasi (m)'
      ]],
      body: gpsRecords.map((r, i) => [
        i + 1,
        r.date,
        r.time || '-',
        r.afdeling,
        r.block,
        r.tph,
        r.harvester,
        r.total,
        r.lat!.toFixed(6),
        r.lng!.toFixed(6),
        typeof r.accuracy === 'number' ? r.accuracy.toFixed(1) : '-'
      ]),
      styles: { fontSize: 7, cellPadding: 2.5 },
      headStyles: { fillColor: [21, 54, 91] }
    });

    void savePDF(doc, `laporan-gps-${date || 'semua'}-${checker}.pdf`);
  };

  return (
    <section className="reports-page">
      <section className="page-title">
        <div>
          <h1>Laporan Grading</h1>
          <p>Rekap pemeriksaan {checker}.</p>
        </div>
      </section>

      <section className="panel">
        <h2>Filter laporan</h2>
        <label>Tanggal</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        <label>Afdeling</label>
        <select value={afdeling} onChange={e => setAfdeling(e.target.value)}>
          <option value="Semua">Semua afdeling</option>
          {afdelings.map(a => <option key={a} value={a}>{a}</option>)}
        </select>

        <div className="report-tabs">
          <button className={mode === 'harvester' ? 'active' : ''} onClick={() => setMode('harvester')}>
            <Users size={16} /> Per Pemanen
          </button>
          <button className={mode === 'block' ? 'active' : ''} onClick={() => setMode('block')}>
            <Blocks size={16} /> Per Blok
          </button>
        </div>
      </section>

      <section className="stats">
        <div className="stat"><span>TPH diperiksa</span><b>{grand.tph}</b></div>
        <div className="stat"><span>Total janjang</span><b>{grand.total}</b></div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>{mode === 'harvester' ? 'Rekap Pemanen' : 'Rekap Blok'}</h2>
          <button className="secondary small" onClick={exportPDF}>
            <FileText size={15} /> PDF
          </button>
          <button className="secondary small" onClick={exportGPSPDF}>
            <MapPin size={15} /> PDF GPS
          </button>
        </div>

        {grouped.length === 0 ? (
          <div className="empty">Belum ada data pada filter ini.</div>
        ) : grouped.map(r => (
          <div className="report-row" key={r.name}>
            <div className="report-heading">
              <b>{r.name}</b>
              <strong>{r.total} janjang</strong>
            </div>
            <small>{r.tph} TPH diperiksa</small>
            <div className="report-categories">
              {CATS.map(c => (
                <span key={c}>{c}: <b>{r.counts[c]}</b></span>
              ))}
            </div>
          </div>
        ))}

        <div className="report-total">
          <b>Total keseluruhan</b>
          <strong>{grand.total} janjang</strong>
          <small>{grand.tph} TPH diperiksa</small>
        </div>
      </section>

      <p className="footnote"><CalendarDays size={14}/> Laporan berdasarkan data lokal Checker yang sedang dipilih.</p>
    </section>
  );
}
