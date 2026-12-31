import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { getRecords, saveRecord, migrateRecords, deleteRecord, exportBackup, importBackup, getAttendance, saveAttendance, type AttendanceItem } from './db';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Geolocation } from '@capacitor/geolocation';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Camera, Images, ClipboardList, LayoutDashboard, History, Download, MapPin, Plus, Save, Trash2, UserRound, AlertTriangle, Settings, Sprout, Volume2, VolumeX, CalendarCheck } from 'lucide-react'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import Reports from './Reports';

type Category = 'Mentah'|'Matang'|'Lewat matang'|'Busuk'|'Tangkai panjang'
type RecordItem = {id:string;checker:string;harvester:string;date:string;time:string;afdeling:string;block:string;tph:string;counts:Record<Category,number>;total:number;lat?:number;lng?:number;accuracy?:number;photo?:string;originalPhoto?:string;photoTime?:string;source:'camera'|'gallery';sync:'local'}
const CATS:Category[]=['Mentah','Matang','Lewat matang','Busuk','Tangkai panjang']
const DEFAULT_CHECKERS:string[]=[]
const DEFAULT_HARVESTERS=['Pemanen 1','Pemanen 2','Pemanen 3','Pemanen 4','Pemanen 5']
const DEFAULT_AFD=['AE','AF','AG']
const DEFAULT_BLOCKS=['A-01','A-02','A-03','A-04','A-05']
const emptyCounts=():Record<Category,number>=>({'Mentah':0,'Matang':0,'Lewat matang':0,'Busuk':0,'Tangkai panjang':0})
const readRecords=():RecordItem[]=>{try{return JSON.parse(localStorage.getItem('tph-records')||'[]')}catch{return []}}
const today=()=>new Date().toISOString().slice(0,10)
const fmt=(d:string)=>new Date(d+'T00:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'})
const id=()=>crypto.randomUUID?.()||String(Date.now())+Math.random()

export default function App(){
 const [checker,setChecker]=useState('')
 const [checkers,setCheckers]=useState<string[]>([])
 const [harvesters,setHarvesters]=useState<string[]>(()=>JSON.parse(localStorage.getItem('tph-harvesters')||'null')||DEFAULT_HARVESTERS)
 const [afdelings,setAfdelings]=useState<string[]>(()=>JSON.parse(localStorage.getItem('tph-afdelings')||'null')||DEFAULT_AFD)
 const [blocks,setBlocks]=useState<string[]>(()=>JSON.parse(localStorage.getItem('tph-blocks')||'null')||DEFAULT_BLOCKS)
 const [attended,setAttended]=useState(false)
 const [attendanceHistory,setAttendanceHistory]=useState<AttendanceItem[]>([])
 const [biometryAvailable,setBiometryAvailable]=useState(false)
 const [biometryChecked,setBiometryChecked]=useState(false)
 const [checkerNameInput,setCheckerNameInput]=useState('')
 const [intro,setIntro]=useState(sessionStorage.getItem('tph-intro-seen')!=='yes')
 const [liveClock,setLiveClock]=useState(()=>new Date())
 const [sound,setSound]=useState(localStorage.getItem('tph-sound')!=='off')
 const [records,setRecords]=useState<RecordItem[]>([])
 const [recordsLoaded,setRecordsLoaded]=useState(false)
 const [page,setPage]=useState<'dashboard'|'input'|'history'|'settings'|'map'|'reports'>('dashboard')
 const [harvester,setHarvester]=useState(DEFAULT_HARVESTERS[0])
 const [afdeling,setAfdeling]=useState('AE')
 const [block,setBlock]=useState(DEFAULT_BLOCKS[0])
 const [tph,setTph]=useState('')
const [previewPhoto,setPreviewPhoto]=useState<string|null>(null)
 const [counts,setCounts]=useState<Record<Category,number>>(emptyCounts())
 const [photo,setPhoto]=useState<string>('')
 const [original,setOriginal]=useState<string>('')
 const [source,setSource]=useState<'camera'|'gallery'>('camera')
 const [gps,setGps]=useState<{lat:number;lng:number;accuracy:number}|null>(null)
 const [gpsStatus,setGpsStatus]=useState('Belum diambil')
 const [busy,setBusy]=useState(false)
 const [notice,setNotice]=useState('')
 const cameraRef=useRef<HTMLInputElement>(null), galleryRef=useRef<HTMLInputElement>(null)
 const total=useMemo(()=>CATS.reduce((s,c)=>s+counts[c],0),[counts])
 const mine=records.filter(r=>r.checker===checker)
 const gpsMine=mine.filter(r=>r.lat!=null&&r.lng!=null)
 const todayLocal=()=>{
  const d=new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 };
 const todayAttendance=attendanceHistory.find(
  item=>item.checker.toLowerCase()===checker.toLowerCase() && item.date===todayLocal() && item.status==='success'
 );
 useEffect(()=>{
  const timer=window.setInterval(()=>setLiveClock(new Date()),1000);
  return ()=>window.clearInterval(timer);
 },[])
 useEffect(()=>{localStorage.setItem('tph-checker',checker)},[checker])
 useEffect(()=>{localStorage.setItem('tph-checkers',JSON.stringify(checkers));localStorage.setItem('tph-harvesters',JSON.stringify(harvesters));localStorage.setItem('tph-afdelings',JSON.stringify(afdelings));localStorage.setItem('tph-blocks',JSON.stringify(blocks))},[checkers,harvesters,afdelings,blocks])
 useEffect(()=>{
  let active=true;
  const loadRecords=async()=>{
    try{
      const legacy=readRecords();
      if(legacy.length) await migrateRecords(legacy);
      const saved=await getRecords();
      if(active) setRecords(saved as RecordItem[]);
      if(active) setRecordsLoaded(true);
    }catch(error){
      console.error('Gagal memuat riwayat:',error);
      if(active) setNotice('Gagal memuat riwayat. Data lama tetap dipertahankan. Periksa penyimpanan perangkat.');
    }
  };
  void loadRecords();

  const loadAttendance = async () => {
    try {
      const savedAttendance = await getAttendance();

      if (active) {
        setAttendanceHistory(savedAttendance);

        const current = new Date();
        const date = `${current.getFullYear()}-${String(current.getMonth()+1).padStart(2,'0')}-${String(current.getDate()).padStart(2,'0')}`;

        // Sesi baru wajib melewati verifikasi biometrik.
        // Riwayat absensi lama tetap disimpan.
        setAttended(false);
        localStorage.removeItem('tph-attendance');
      }
    } catch (error) {
      console.error('Gagal memuat absensi:', error);
      if (active) setNotice('Gagal memuat riwayat absensi.');
    }
  };

  const checkBiometry = async () => {
    try {
      const result = await BiometricAuth.checkBiometry();
      if (active) setBiometryAvailable(result.isAvailable);
    } catch (error) {
      console.error('Pemeriksaan biometrik gagal:', error);
      if (active) setBiometryAvailable(false);
    } finally {
      if (active) setBiometryChecked(true);
    }
  };

  void loadAttendance();
  void checkBiometry();
  return ()=>{active=false};
},[])
const handleBackup=async()=>{
  try{
    const data=await exportBackup();
    const filename=`backup-grading-tph-${today()}.json`;

    const saved=await Filesystem.writeFile({
      path:filename,
      data:JSON.stringify(data,null,2),
      directory:Directory.Cache,
      encoding:Encoding.UTF8
    });

    await Share.share({
      title:filename,
      text:'Backup data Grading TPH Checker',
      url:saved.uri,
      dialogTitle:'Simpan atau bagikan backup'
    });

    setNotice('File backup siap dibagikan atau disimpan.');
  }catch(error){
    console.error('Backup gagal:',error);
    setNotice('Backup gagal: '+String(error));
  }
};

const handleImport=async(file:File)=>{
  try{
    const data=JSON.parse(await file.text());
    const count=await importBackup(data);
    const saved=await getRecords();
    const savedAttendance=await getAttendance();
    setRecords(saved as RecordItem[]);
    setAttendanceHistory(savedAttendance);
    setNotice(`${count} catatan grading dan ${savedAttendance.length} riwayat absensi berhasil diproses.`);
  }catch(error){
    console.error(error);
    setNotice('Impor gagal. Periksa file backup.');
  }
};
 const getGPS=async():Promise<{lat:number;lng:number;accuracy:number}|null>=>{
  try{
    setGpsStatus('Meminta izin lokasi Android...');
    const permission=await Geolocation.requestPermissions();
    if(permission.location!=='granted'){
      setGpsStatus('Izin GPS belum diberikan');
      return null;
    }
    setGpsStatus('Mengambil lokasi...');
    const p=await Geolocation.getCurrentPosition({
      enableHighAccuracy:true,
      timeout:20000,
      maximumAge:0
    });
    const g={lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy};
    setGps(g);
    setGpsStatus('Akurasi ±'+Math.round(g.accuracy)+' m');
    return g;
  }catch(e){
    setGpsStatus('GPS gagal. Periksa izin dan aktifkan lokasi.');
    return null;
  }
};

 const watermark=async(file:File,who:string,g:{lat:number;lng:number;accuracy:number}|null,dt:Date)=>{
   const url=URL.createObjectURL(file)
   const img=new Image()
   await new Promise<void>((res,rej)=>{img.onload=()=>res();img.onerror=()=>rej();img.src=url})
   const canvas=document.createElement('canvas');const ratio=Math.min(1,900/img.naturalWidth);canvas.width=Math.round(img.naturalWidth*ratio);canvas.height=Math.round(img.naturalHeight*ratio)
   const ctx=canvas.getContext('2d')!;ctx.drawImage(img,0,0,canvas.width,canvas.height)
   const scale=Math.max(1,canvas.width/900), pad=18*scale, line=27*scale
   const stamp=[`CHECKER: ${who}`,`PEMANEN: ${harvester}`,`AFD: ${afdeling} | BLOK: ${block} | TPH: ${tph||'-'}`,`WAKTU INPUT: ${dt.toLocaleString('id-ID')}`,g?`GPS: ${g.lat.toFixed(6)}, ${g.lng.toFixed(6)} (±${Math.round(g.accuracy)} m)`:'GPS: TIDAK TERSEDIA']
   const boxH=stamp.length*line+pad*1.6
   ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,canvas.height-boxH,canvas.width,boxH)
   ctx.fillStyle='#fff';ctx.font=`600 ${18*scale}px Arial`;ctx.textBaseline='top'
   stamp.forEach((s,i)=>ctx.fillText(s,pad,canvas.height-boxH+pad/2+i*line,canvas.width-pad*2))
   URL.revokeObjectURL(url)
   return canvas.toDataURL('image/jpeg',.88)
 }
 const onPhoto=async(e:ChangeEvent<HTMLInputElement>,kind:'camera'|'gallery')=>{
   const f=e.target.files?.[0];if(!f)return
   setBusy(true);setSource(kind)
   try{
     const dt=new Date()
     const g=await getGPS()
     const originalUrl=await new Promise<string>(res=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.readAsDataURL(f)})
     const marked=await watermark(f,checker,g,dt)
     setOriginal(originalUrl);setPhoto(marked);setNotice('Foto berhasil diberi watermark. Periksa hasilnya sebelum menyimpan.')
   }catch{setNotice('Foto gagal diproses. Coba gunakan foto lain.')}
   finally{setBusy(false);e.target.value=''}
 }
 const save=async()=>{
   if(!recordsLoaded){setNotice('Riwayat masih dimuat. Tunggu sebentar.');return}
   if(!tph.trim()){setNotice('Nomor TPH wajib diisi.');return}
   if(!photo){setNotice('Ambil foto atau pilih foto bukti terlebih dahulu.');return}
   if(total<1){setNotice('Isi jumlah janjang pada minimal satu kategori.');return}
   setBusy(true);
   try{
     const now=new Date();
     const item:RecordItem={id:id(),checker,harvester,date:today(),time:now.toLocaleTimeString('id-ID'),afdeling,block,tph:tph.trim(),counts,total,lat:gps?.lat,lng:gps?.lng,accuracy:gps?.accuracy,photo,originalPhoto:original,photoTime:now.toISOString(),source,sync:'local'};
     await saveRecord(item);
     setRecords(prev=>[item,...prev]);
     setCounts(emptyCounts());setTph('');setPhoto('');setOriginal('');setGps(null);
     setPage('history');setNotice('Pemeriksaan berhasil disimpan di perangkat ini.');
   }catch(error){
     console.error('Gagal menyimpan pemeriksaan:',error);
     setNotice('Gagal menyimpan. Periksa ruang penyimpanan perangkat lalu coba lagi.');
   }finally{
     setBusy(false);
   }
 }
 const exportCSV=async()=>{
  try{
    const rows=[['Tanggal','Jam','Checker','Pemanen','Afdeling','Blok','TPH',...CATS,'Total','Latitude','Longitude'],...mine.map(r=>[r.date,r.time,r.checker,r.harvester,r.afdeling,r.block,r.tph,...CATS.map(c=>r.counts[c]),r.total,r.lat??'',r.lng??''])]
    const csv=rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n')
    const filename=`rekap-grading-${checker}-${today()}.csv`
    const saved=await Filesystem.writeFile({path:filename,data:'\ufeff'+csv,directory:Directory.Cache,encoding:Encoding.UTF8})
    await Share.share({title:filename,text:'Rekap Grading TPH Checker - format CSV untuk Excel',url:saved.uri,dialogTitle:'Simpan atau bagikan rekap'})
    setNotice('File rekap siap dibagikan atau disimpan.')
  }catch(error){
    console.error('Ekspor CSV gagal:',error)
    setNotice('Ekspor gagal: '+String(error))
  }
}
 const speakGreeting=async(enabled=true,checkerName=checker)=>{
  if(!enabled)return;
  const hour=new Date().getHours();
  const greeting=hour>=4&&hour<11?'Selamat pagi':hour>=11&&hour<15?'Selamat siang':hour>=15&&hour<18?'Selamat sore':'Selamat malam';
  try{
    await TextToSpeech.stop();
    await TextToSpeech.speak({
      text:`${greeting}, ${checkerName}. Selamat bertugas. Semoga pekerjaan hari ini berjalan lancar.`,
      lang:'id-ID',rate:0.9,pitch:1.0,volume:1.0,category:'ambient',queueStrategy:1
    });
  }catch(error){
    console.error('Suara sapaan gagal:',error);
    setNotice('Suara tidak tersedia. Periksa mesin Text-to-Speech Bahasa Indonesia di pengaturan Android.');
  }
};

const toggleSound=()=>{
  setSound(current=>{
    const next=!current;
    localStorage.setItem('tph-sound',next?'on':'off');
    if(next)void speakGreeting(true);
    return next;
  });
};

const startAttendance=async()=>{
  const name=checkerNameInput.trim();
  if(!name){
    setNotice('Masukkan nama Checker terlebih dahulu.');
    return;
  }
  try{
    const availability=await BiometricAuth.checkBiometry();
    if(!availability.isAvailable){
      setNotice('Biometrik tidak tersedia. Periksa pengaturan keamanan HP.');
      return;
    }
    await BiometricAuth.authenticate({
      reason:'Verifikasi biometrik untuk absensi masuk',
      cancelTitle:'Batal',
      allowDeviceCredential:false,
      androidTitle:'Absensi Checker',
      androidSubtitle:'Verifikasi sidik jari atau wajah',
      androidConfirmationRequired:false,
      androidBiometryStrength:0
    });
    const now=new Date();
    const date=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const time=now.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
    const existing=attendanceHistory.find(item=>item.checker.toLowerCase()===name.toLowerCase() && item.date===date && item.status==='success');
    if(!existing){
      const item:AttendanceItem={
        id:`${date}::${name.toLowerCase()}`,
        checker:name,date,time,timestamp:now.getTime(),
        method:'biometric',status:'success'
      };
      await saveAttendance(item);
      setAttendanceHistory(prev=>[...prev,item]);
    }
    setChecker(name);
    setCheckerNameInput(name);
    localStorage.setItem('tph-checker',name);
    localStorage.setItem('tph-attendance','active');
    setAttended(true);
    setNotice(existing?`Verifikasi berhasil. Jam masuk tercatat pukul ${existing.time}.`:`Absensi berhasil. Jam masuk ${time}.`);
    if(sound) await speakGreeting(true,name);
  }catch(error){
    console.error('Verifikasi biometrik gagal:',error);
    setAttended(false);
    localStorage.removeItem('tph-attendance');
    setNotice('Verifikasi biometrik gagal atau dibatalkan. Absensi tidak dicatat.');
  }
};
const endAttendance=()=>{localStorage.removeItem('tph-attendance');setAttended(false);setNotice('Sesi absensi diakhiri.')};
const addItem=(kind:'checker'|'harvester'|'afdeling'|'block')=>{const label=kind==='checker'?'Checker':kind==='harvester'?'Pemanen':kind==='afdeling'?'Afdeling':'Blok';const value=prompt(`Nama ${label} baru:`)?.trim();if(!value)return;const setter=kind==='checker'?setCheckers:kind==='harvester'?setHarvesters:kind==='afdeling'?setAfdelings:setBlocks;setter(prev=>prev.includes(value)?prev:[...prev,value]);setNotice(`${label} ditambahkan.`)}
 const remove=async(rid:string)=>{
   if(!confirm('Hapus catatan pemeriksaan ini?'))return;
   try{
     await deleteRecord(rid);
     setRecords(p=>p.filter(r=>r.id!==rid));
     setNotice('Catatan berhasil dihapus.');
   }catch(error){
     console.error('Gagal menghapus catatan:',error);
     setNotice('Catatan gagal dihapus. Silakan coba lagi.');
   }
 }
 return <div className="app">
  {intro&&<div className="splash"><div className="splash-mark"><Sprout size={58}/></div><div className="splash-title">GRADING TPH</div><div className="splash-sub">CHECKER</div><p>PALM OIL HARVEST GRADING SYSTEM</p><strong>Created by Adi Plasma Checker</strong><small>VERSION 2.1</small><button className="primary splash-enter" onClick={()=>{setIntro(false);sessionStorage.setItem('tph-intro-seen','yes');}}>Masuk Aplikasi <Volume2 size={17}/></button><button className="splash-mute" onClick={()=>{setSound(v=>{localStorage.setItem('tph-sound',v?'off':'on');return !v})}}>{sound?<Volume2 size={16}/>:<VolumeX size={16}/>} Suara pembuka {sound?'aktif':'mati'}</button></div>}
  {!attended&& !intro&&<div className="attendance-screen"><div className="attendance-card"><div className="splash-mark small-mark"><CalendarCheck size={35}/></div><span className="eyebrow">ABSENSI HARIAN</span><h1>Mulai bertugas</h1><p>Masukkan identitas checker sebelum melakukan pemeriksaan.</p><label>Nama Checker</label><input type="text" value={checkerNameInput} onChange={e=>setCheckerNameInput(e.target.value)} placeholder="Masukkan nama Checker" autoComplete="name"/><div className="attendance-date">{new Date().toLocaleString('id-ID',{dateStyle:'full',timeStyle:'short'})}</div><button className="primary big" onClick={startAttendance}>Mulai Absensi</button></div></div>}
  {attended&&!intro&&<>
  <header><div className="brand"><div className="brand-icon">🌴</div><div><b>GRADING TPH</b><small>CHECKER FIELD APP</small></div></div><div className="profile"><UserRound size={17}/><span>{checker}</span></div></header>
  <main>
   {page==='dashboard'&&<>
<section className="v3-banner">
  <div className="v3-banner-top">
    <span>GRADING TPH CHECKER V2.1</span>
    <span className="v3-date">
          {liveClock.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
          <br/>
          {liveClock.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})} WITA
        </span>
  </div>
  <div className="v3-banner-bottom">
    <div>
      <small>SELAMAT BERTUGAS</small>
      <h1>Halo, {checker} 👋</h1>
      <p>Semoga pekerjaan hari ini lancar.</p>
    </div>
    <button className="v3-sound" onClick={()=>void speakGreeting(sound)} aria-label="Putar suara sapaan">
      {sound?<Volume2/>:<VolumeX/>}
    </button>
  </div>
</section>

<section className="v3-attendance">
  <div className="v3-attendance-icon"><CalendarCheck/></div>
  <div className="v3-attendance-info">
    <b>Absensi Hari Ini</b>
    <small>Checker: {checker}</small>
    <small>{liveClock.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</small>
    <small>Jam masuk: {todayAttendance?.time ?? '--:--:--'}</small>
  </div>
  <span className="v3-active">● AKTIF</span>
</section>

<section className="v3-menu-section">
  <div className="v3-section-heading">
    <h2>Menu Utama</h2>
    <small>Pilih fitur aplikasi</small>
  </div>
  <div className="v3-menu-grid">
    <button className="v3-menu-card blue" onClick={()=>setPage('input')}>
      <span><Plus/></span><b>Input Grading</b><small>Periksa TPH</small>
    </button>
    <button className="v3-menu-card green" onClick={()=>setPage('history')}>
      <span><ClipboardList/></span><b>Data Grading</b><small>Riwayat pemeriksaan</small>
    </button>
    <button className="v3-menu-card orange" onClick={()=>setPage('reports')}>
      <span><UserRound/></span><b>Rekap Pemanen</b><small>Hasil per pemanen</small>
    </button>
    <button className="v3-menu-card teal" onClick={()=>setPage('map')}>
      <span><MapPin/></span><b>Peta TPH</b><small>Lokasi pemeriksaan</small>
    </button>
    <button className="v3-menu-card purple" onClick={()=>setPage('reports')}>
      <span><History/></span><b>Laporan</b><small>Rekap grading</small>
    </button>
    <button className="v3-menu-card emerald" onClick={exportCSV}>
      <span><Download/></span><b>Ekspor Excel</b><small>Unduh data CSV</small>
    </button>
  </div>
</section>

<section className="v3-summary">
  <div className="v3-section-heading">
    <h2>Ringkasan Hari Ini</h2>
    <small>{fmt(today())}</small>
  </div>
  <div className="v3-summary-main">
    <div><small>TPH Diperiksa</small><b>{mine.filter(r=>r.date===today()).length}</b></div>
    <div><small>Total Janjang</small><b>{mine.filter(r=>r.date===today()).reduce((sum,r)=>sum+r.total,0)}</b></div>
  </div>
  <div className="v3-category-grid">
    {CATS.map((category,index)=>{
      const amount=mine.filter(r=>r.date===today()).reduce((sum,r)=>sum+(r.counts?.[category]||0),0);
      return <div className="v3-category" key={category}>
        <span>{category}</span><b>{amount}</b>
      </div>;
    })}
  </div>
</section>

<section className="panel v3-recent">
  <div className="panel-head">
    <h2>Aktivitas Terbaru</h2>
    <button className="link" onClick={()=>setPage('history')}>Lihat semua</button>
  </div>
  {mine.slice(0,3).length?mine.slice(0,3).map(r=><RecordRow key={r.id} r={r}/>):<Empty text="Belum ada pemeriksaan. Mulai dengan input TPH pertama."/>}
</section>
</>}
   {page==='input'&&<><section className="page-title"><button className="back" onClick={()=>setPage('dashboard')}>‹</button><div><h1>Input Grading</h1><p>Catat hasil pemeriksaan satu TPH.</p></div></section>
    <section className="panel form">
     <h2>Identitas pemeriksaan</h2>
     <label>Checker</label><input value={checker} readOnly/>
     <label>Nama pemanen</label><select value={harvester} onChange={e=>setHarvester(e.target.value)}>{harvesters.map(n=><option key={n}>{n}</option>)}</select>
     <div className="two"><div><label>Afdeling</label><select value={afdeling} onChange={e=>setAfdeling(e.target.value)}>{afdelings.map(n=><option key={n}>{n}</option>)}</select></div><div><label>Blok</label><select value={block} onChange={e=>setBlock(e.target.value)}>{blocks.map(n=><option key={n}>{n}</option>)}</select></div></div>
     <label>Nomor TPH</label><input inputMode="numeric" placeholder="Contoh: 001" value={tph} onChange={e=>setTph(e.target.value)}/>
     <div className="divider"/>
     <div className="row-between"><h2>Jumlah janjang</h2><span className="total-chip">Total {total}</span></div>
     <p className="muted tiny">Masukkan jumlah tiap kategori. Tangkai panjang dihitung sebagai kategori terpisah.</p>
     {CATS.map(c=><div className="count-row" key={c}><b>{c}</b><div className="stepper"><button onClick={()=>setCounts(p=>({...p,[c]:Math.max(0,p[c]-1)}))}>−</button><input aria-label={c} type="number" min="0" value={counts[c]} onChange={e=>setCounts(p=>({...p,[c]:Math.max(0,Number(e.target.value)||0)}))}/><button onClick={()=>setCounts(p=>({...p,[c]:p[c]+1}))}>+</button></div></div>)}
     <div className="divider"/>
     <h2>Bukti foto</h2><p className="muted tiny">Watermark memuat Checker, pemanen, afdeling, blok, TPH, waktu input, dan GPS.</p>
     <div className="gps"><MapPin size={18}/><div><b>Lokasi GPS</b><small>{gpsStatus}</small></div></div>
     <div className="photo-actions"><button className="secondary" onClick={()=>cameraRef.current?.click()}><Camera/> Kamera</button><button className="secondary" onClick={()=>galleryRef.current?.click()}><Images/> Galeri</button></div>
     <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={e=>onPhoto(e,'camera')}/>
     <input ref={galleryRef} type="file" accept="image/*" hidden onChange={e=>onPhoto(e,'gallery')}/>
     {busy&&<p className="muted">Memproses foto dan mengambil GPS…</p>}
     {photo&&<div className="preview"><img src={photo}/><button className="remove-photo" onClick={()=>{setPhoto('');setOriginal('')}}>Hapus foto</button></div>}
     <button className="primary big" disabled={busy} onClick={save}><Save size={18}/> Simpan pemeriksaan</button>
     <p className="footnote"><AlertTriangle size={14}/> Versi awal menyimpan data dan foto di perangkat ini saja.</p>
    </section>
   </>}{page==='reports'&&<Reports records={mine} checker={checker} afdelings={afdelings}/>}{page==='settings'&&<><section className="page-title"><button className="back" onClick={()=>setPage('dashboard')}>‹</button><div><h1>Pengaturan Admin</h1><p>Kelola data pilihan aplikasi di perangkat ini.</p></div></section><section className="panel admin-panel">{([['Checker',checkers,'checker'],['Pemanen',harvesters,'harvester'],['Afdeling',afdelings,'afdeling'],['Blok',blocks,'block']] as const).map(([title,items,kind])=><div className="admin-group" key={kind}><div className="panel-head"><h2>{title}</h2><button className="secondary small" onClick={()=>addItem(kind)}>＋ Tambah</button></div><div className="admin-chips">{items.map(item=><button className="admin-chip" key={item} onClick={()=>{if(confirm(`Hapus ${item}?`)){const setter=kind==='checker'?setCheckers:kind==='harvester'?setHarvesters:kind==='afdeling'?setAfdelings:setBlocks;setter(prev=>prev.filter(x=>x!==item))}}}>{item} ×</button>)}</div></div>)}<div className="divider"/><button className="secondary big" onClick={handleBackup}><Download/> Backup Data</button><label className="secondary big"><Download/> Impor Backup<input type="file" accept=".json,application/json" style={{display:'none'}} onChange={e=>{const file=e.target.files?.[0];if(file)void handleImport(file);e.target.value='';}}/></label><button className="secondary big" onClick={()=>{setSound(v=>{localStorage.setItem('tph-sound',v?'off':'on');return !v})}}>{sound?<Volume2/>:<VolumeX/>} Suara pembuka: {sound?'Aktif':'Mati'}</button><button className="secondary big" onClick={endAttendance}>Akhiri sesi absensi</button></section></>}{page==='map'&&<><section className="page-title"><button className="back" onClick={()=>setPage('dashboard')}>‹</button><div><h1>Peta GPS TPH</h1><p>Lokasi pemeriksaan milik {checker}.</p></div></section><section className="panel"><div className="panel-head"><h2>Lokasi tersimpan</h2><b>{gpsMine.length} titik</b></div>{gpsMine.length?<><div style={{height:360,width:'100%',borderRadius:12,overflow:'hidden'}}><MapContainer center={[gpsMine[0].lat!,gpsMine[0].lng!]} zoom={16} scrollWheelZoom style={{height:'100%',width:'100%'}}><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{gpsMine.map(r=><CircleMarker key={r.id} center={[r.lat!,r.lng!]} radius={9} pathOptions={{color:'#16834a',fillColor:'#20a464',fillOpacity:0.85}}><Popup><b>TPH {r.tph}</b><br/>Blok {r.block}<br/>Afdeling {r.afdeling}<br/>Pemanen: {r.harvester}<br/>Janjang: {r.total}<br/>{r.date} {r.time}<br/>GPS: {r.lat!.toFixed(6)}, {r.lng!.toFixed(6)}</Popup></CircleMarker>)}</MapContainer></div><div className="gps-list">{gpsMine.map(r=><div className="record-wrap" key={r.id}><RecordRow r={r}/><small className="muted">GPS: {r.lat!.toFixed(6)}, {r.lng!.toFixed(6)} · TPH {r.tph}</small></div>)}</div></>:<Empty text="Belum ada catatan grading dengan koordinat GPS. Aktifkan GPS saat menyimpan pemeriksaan."/ >}</section></>}{page==='history'&&<><section className="page-title"><button className="back" onClick={()=>setPage('dashboard')}>‹</button><div><h1>Riwayat Grading</h1><p>Hanya data milik {checker} yang ditampilkan.</p></div></section>
    <div className="history-tools"><span>{mine.length} catatan</span><button className="secondary small" onClick={exportCSV}><Download size={16}/> Ekspor CSV</button></div>
    <section className="panel">{mine.length?mine.map(r=><div className="record-wrap" key={r.id}><RecordRow r={r}/><div className="record-detail">{r.photo&&<img src={r.photo} onClick={()=>setPreviewPhoto(r.photo!)} style={{cursor:'zoom-in'}}/>}<div><small>{r.harvester} · {r.afdeling}/{r.block} · TPH {r.tph}</small><b>{CATS.map(c=>`${c}: ${r.counts[c]}`).join(' • ')}</b>{r.lat&&<small>GPS {r.lat.toFixed(6)}, {r.lng?.toFixed(6)} (±{Math.round(r.accuracy||0)} m)</small>}</div><button className="icon-btn" onClick={()=>remove(r.id)} aria-label="Hapus"><Trash2 size={16}/></button></div></div>):<Empty text="Belum ada catatan grading untuk Checker ini."/>}</section>
   </>}
{previewPhoto&&<PhotoZoom src={previewPhoto} onClose={()=>setPreviewPhoto(null)}/>}
   {notice&&<div className="toast" onClick={()=>setNotice('')}>{notice} <b>×</b></div>}
  </main>
  <nav><button className={page==='dashboard'?'active':''} onClick={()=>setPage('dashboard')}><LayoutDashboard/><span>Beranda</span></button><button className={page==='input'?'active':''} onClick={()=>setPage('input')}><ClipboardList/><span>Input</span></button><button className={page==='history'?'active':''} onClick={()=>setPage('history')}><History/><span>Riwayat</span></button><button className={page==='map'?'active':''} onClick={()=>setPage('map')}><MapPin/><span>Peta GPS</span></button><button className={page==='reports'?'active':''} onClick={()=>setPage('reports')}><ClipboardList/><span>Laporan</span></button><button className={page==='settings'?'active':''} onClick={()=>setPage('settings')}><Settings/><span>Admin</span></button></nav>
  </>}
 </div>
}
function RecordRow({r}:{r:RecordItem}){return <div className="record-row"><div className="record-icon"><ClipboardList size={18}/></div><div className="record-main"><b>TPH {r.tph} · Blok {r.block}</b><small>{fmt(r.date)} · {r.time} · {r.checker}</small></div><div className="record-total"><b>{r.total}</b><small>Janjang</small></div></div>}
function Empty({text}:{text:string}){return <div className="empty"><ClipboardList size={30}/><p>{text}</p></div>}



function PhotoZoom({src,onClose}:{src:string;onClose:()=>void}) {
  const [scale,setScale]=useState(1);
  const [offset,setOffset]=useState({x:0,y:0});
  const pointers=useRef(new Map<number,{x:number;y:number}>());
  const start=useRef({x:0,y:0,offsetX:0,offsetY:0,scale:1,distance:0});
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));

  const down=(e:React.PointerEvent<HTMLDivElement>)=>{
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const pts=[...pointers.current.values()];
    if(pts.length===1) start.current={x:e.clientX,y:e.clientY,offsetX:offset.x,offsetY:offset.y,scale,distance:0};
    if(pts.length===2) start.current={...start.current,scale,distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)};
  };

  const move=(e:React.PointerEvent<HTMLDivElement>)=>{
    if(!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const pts=[...pointers.current.values()];
    if(pts.length===2 && start.current.distance>0){
      const d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      setScale(clamp(start.current.scale*d/start.current.distance,1,5));
    }else if(pts.length===1 && scale>1){
      setOffset({x:start.current.offsetX+e.clientX-start.current.x,y:start.current.offsetY+e.clientY-start.current.y});
    }
  };

  const up=(e:React.PointerEvent<HTMLDivElement>)=>{
    pointers.current.delete(e.pointerId);
    const remaining=[...pointers.current.entries()][0];
    if(remaining){
      start.current={x:remaining[1].x,y:remaining[1].y,offsetX:offset.x,offsetY:offset.y,scale,distance:0};
    }
  };

  const reset=()=>{setScale(1);setOffset({x:0,y:0});};
  return <div className="photo-modal" onClick={onClose}>
    <button className="photo-close" onClick={onClose}>×</button>
    <button className="photo-reset" onClick={e=>{e.stopPropagation();reset();}}>Reset</button>
    <div className="photo-zoom-area" onClick={e=>e.stopPropagation()} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <img src={src} draggable={false} style={{transform:`translate(${offset.x}px,${offset.y}px) scale(${scale})`}}/>
    </div>
    <span className="photo-zoom-label">{Math.round(scale*100)}%</span>
  </div>;
}
