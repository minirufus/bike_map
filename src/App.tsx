import { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type VehicleTypes = {
  velo: number;
  evelo: number;
  kick: number;
  escooter: number;
};

type Station = {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  types: VehicleTypes;
  status: "active" | "busy" | "empty";
};

type BikePath = {
  id: number;
  name: string;
  coords: [number, number][];
  kind: "main" | "shared" | "park";
  length: string;
};

type PickedPoint = {
  lat: number;
  lng: number;
};

const STATIONS_BASE: Station[] = [
  { id: 1, name: "Соборная площадь", address: "пл. Соборная, 1 • центр", lat: 52.6119, lng: 39.5977, types: { velo: 6, evelo: 3, kick: 8, escooter: 15 }, status: "active" },
  { id: 2, name: "Петровский проезд", address: "Драматический театр • фонтаны", lat: 52.6089, lng: 39.5992, types: { velo: 2, evelo: 5, kick: 14, escooter: 22 }, status: "active" },
  { id: 3, name: "Комсомольский пруд • Восток", address: "Набережная, 12", lat: 52.6105, lng: 39.6038, types: { velo: 9, evelo: 2, kick: 4, escooter: 11 }, status: "active" },
  { id: 4, name: "Нижний парк", address: "ул. Карла Маркса, главный вход", lat: 52.6122, lng: 39.6025, types: { velo: 12, evelo: 4, kick: 6, escooter: 9 }, status: "active" },
  { id: 5, name: "Парк Победы • Вход", address: "пр-т Победы, 112", lat: 52.6135, lng: 39.5755, types: { velo: 4, evelo: 6, kick: 18, escooter: 26 }, status: "busy" },
  { id: 6, name: "Парк Победы • Аллея", address: "Аллея Славы, внутри парка", lat: 52.6172, lng: 39.58, types: { velo: 7, evelo: 3, kick: 2, escooter: 5 }, status: "active" },
  { id: 7, name: "Площадь Победы", address: "пр-т Победы, 5", lat: 52.6075, lng: 39.586, types: { velo: 1, evelo: 1, kick: 11, escooter: 19 }, status: "active" },
  { id: 8, name: "ТРЦ Ривьера", address: "ул. Катукова, 51", lat: 52.6008, lng: 39.558, types: { velo: 3, evelo: 2, kick: 15, escooter: 24 }, status: "active" },
  { id: 9, name: "Стадион Металлург", address: "ул. Первомайская, 59", lat: 52.6001, lng: 39.6058, types: { velo: 5, evelo: 0, kick: 7, escooter: 12 }, status: "active" },
  { id: 10, name: "Центральный рынок", address: "ул. Терешковой, 6", lat: 52.6102, lng: 39.5865, types: { velo: 0, evelo: 0, kick: 3, escooter: 8 }, status: "empty" },
  { id: 11, name: "ЖД Вокзал Липецк", address: "ул. Гагарина, 106", lat: 52.5935, lng: 39.591, types: { velo: 2, evelo: 4, kick: 20, escooter: 31 }, status: "busy" },
  { id: 12, name: "ЛГТУ", address: "ул. Московская, 30", lat: 52.6028, lng: 39.5475, types: { velo: 8, evelo: 5, kick: 9, escooter: 14 }, status: "active" },
  { id: 13, name: "Площадь Мира", address: "пр-т Мира, 22", lat: 52.6228, lng: 39.5925, types: { velo: 6, evelo: 2, kick: 5, escooter: 10 }, status: "active" },
  { id: 14, name: "Быханов сад", address: "ул. Гагарина, 70", lat: 52.6055, lng: 39.5868, types: { velo: 10, evelo: 3, kick: 8, escooter: 13 }, status: "active" },
  { id: 15, name: "ул. Гагарина • Октябрьский", address: "ул. Гагарина, 108", lat: 52.6005, lng: 39.5745, types: { velo: 1, evelo: 3, kick: 12, escooter: 18 }, status: "active" },
  { id: 16, name: "19-й микрорайон", address: "Сиреневый пр-д, 4", lat: 52.5715, lng: 39.5705, types: { velo: 0, evelo: 2, kick: 6, escooter: 9 }, status: "active" },
  { id: 17, name: "Набережная • Мост", address: "ул. 50 лет НЛМК, 8", lat: 52.6058, lng: 39.6105, types: { velo: 14, evelo: 6, kick: 4, escooter: 7 }, status: "active" },
  { id: 18, name: "НЛМК • Пл. Франценюка", address: "пл. Металлургов, 2", lat: 52.636, lng: 39.611, types: { velo: 2, evelo: 1, kick: 9, escooter: 16 }, status: "busy" },
  { id: 19, name: "Сырский Рудник", address: "ул. Минская, 2 • ДК", lat: 52.642, lng: 39.554, types: { velo: 3, evelo: 1, kick: 2, escooter: 4 }, status: "active" },
  { id: 20, name: "Молодежный парк", address: "ул. Кривенкова, 25", lat: 52.58, lng: 39.5915, types: { velo: 5, evelo: 2, kick: 11, escooter: 15 }, status: "active" },
  { id: 21, name: "Космонавтов • ТЦ", address: "ул. Космонавтов, 98", lat: 52.6205, lng: 39.5565, types: { velo: 4, evelo: 4, kick: 10, escooter: 20 }, status: "active" },
];

const BIKE_PATHS: BikePath[] = [
  {
    id: 1,
    name: "Центральный коридор • Зегеля - Ленина",
    coords: [
      [52.6145, 39.5905],
      [52.6125, 39.5925],
      [52.611, 39.5945],
      [52.6095, 39.5975],
      [52.607, 39.6005],
      [52.6045, 39.603],
      [52.602, 39.6055],
    ],
    kind: "main",
    length: "2.1 км",
  },
  {
    id: 2,
    name: "Ул. Гагарина • от рынка до вокзала",
    coords: [
      [52.6105, 39.5865],
      [52.6075, 39.586],
      [52.6055, 39.5868],
      [52.6025, 39.583],
      [52.6005, 39.5745],
      [52.5975, 39.585],
      [52.5935, 39.591],
    ],
    kind: "main",
    length: "3.4 км",
  },
  {
    id: 3,
    name: "Набережная • Комсомольский пруд кольцо",
    coords: [
      [52.613, 39.605],
      [52.61, 39.609],
      [52.606, 39.61],
      [52.603, 39.607],
      [52.605, 39.602],
      [52.609, 39.6],
      [52.613, 39.605],
    ],
    kind: "park",
    length: "1.8 км",
  },
  {
    id: 4,
    name: "Парк Победы • кольцевой",
    coords: [
      [52.618, 39.573],
      [52.62, 39.577],
      [52.621, 39.582],
      [52.619, 39.586],
      [52.616, 39.584],
      [52.615, 39.578],
      [52.618, 39.573],
    ],
    kind: "park",
    length: "2.6 км",
  },
  {
    id: 5,
    name: "Ул. Космонавтов • связка",
    coords: [
      [52.6205, 39.5565],
      [52.615, 39.565],
      [52.61, 39.575],
      [52.6135, 39.5755],
    ],
    kind: "shared",
    length: "1.2 км",
  },
  {
    id: 6,
    name: "Связка Центральный рынок - Быханов",
    coords: [
      [52.6102, 39.5865],
      [52.608, 39.586],
      [52.6055, 39.5868],
    ],
    kind: "shared",
    length: "0.6 км",
  },
  {
    id: 7,
    name: "Набережная - Металлург",
    coords: [
      [52.6058, 39.6105],
      [52.603, 39.607],
      [52.6001, 39.6058],
    ],
    kind: "shared",
    length: "0.9 км",
  },
];

const DRAWN_BIKE_PATHS: BikePath[] = [
  {
    id: 1,
    name: "Новая велодорожка",
    coords: [
      [52.609868, 39.601818],
      [52.615776, 39.612402],
    ],
    kind: "main",
    length: "0.96 км",
  },
  {
    id: 2,
    name: "Велодорожка 2",
    coords: [
      [52.617551, 39.595413],
      [52.617104, 39.588209],
    ],
    kind: "main",
    length: "0.49 км",
  },
  {
    id: 3,
    name: "Велодорожка 3",
    coords: [
      [52.622757, 39.567459],
      [52.622207, 39.556763],
    ],
    kind: "main",
    length: "0.73 км",
  },
  {
    id: 4,
    name: "Велодорожка 4",
    coords: [
      [52.602305, 39.61259],
      [52.606337, 39.617751],
    ],
    kind: "main",
    length: "0.57 км",
  },
];

type FilterState = {
  velo: boolean;
  evelo: boolean;
  kick: boolean;
  escooter: boolean;
};

export default function App() {
  const [stations, setStations] = useState<Station[]>(STATIONS_BASE);
  const [selectedId, setSelectedId] = useState<number | null>(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterState>({ velo: true, evelo: true, kick: true, escooter: true });
  const [showPaths, setShowPaths] = useState(true);
  const [mapStyle, setMapStyle] = useState<"light" | "sat" >("light");
  const [routeActive, setRouteActive] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<"list" | "map">("map");
  const [pickedPoint, setPickedPoint] = useState<PickedPoint | null>(null);

  const selectedStation = useMemo(() => stations.find(s => s.id === selectedId) || null, [stations, selectedId]);
  const pickedPointSnippet = pickedPoint ? `[${pickedPoint.lat.toFixed(6)}, ${pickedPoint.lng.toFixed(6)}]` : "";

  const getFilteredCount = (s: Station) => {
    let c = 0;
    if (filters.velo) c += s.types.velo;
    if (filters.evelo) c += s.types.evelo;
    if (filters.kick) c += s.types.kick;
    if (filters.escooter) c += s.types.escooter;
    return c;
  };

  const filteredStations = useMemo(() => {
    return stations.filter(s => {
      if (search && !s.name.toLowerCase().includes(search.toLowerCase()) && !s.address.toLowerCase().includes(search.toLowerCase())) return false;
      const cnt = getFilteredCount(s);
      if (cnt === 0) return false;
      return true;
    });
  }, [stations, search, filters]);

  const totals = useMemo(() => {
    let velo = 0, evelo = 0, kick = 0, escooter = 0;
    stations.forEach(s => {
      velo += s.types.velo;
      evelo += s.types.evelo;
      kick += s.types.kick;
      escooter += s.types.escooter;
    });
    return { velo, evelo, kick, escooter, all: velo+evelo+kick+escooter };
  }, [stations]);

  const filteredTotals = useMemo(() => {
    let c = 0;
    filteredStations.forEach(s => c += getFilteredCount(s));
    return c;
  }, [filteredStations]);

  // live jitter
  useEffect(() => {
    const iv = setInterval(() => {
      setStations(prev => prev.map(s => {
        if (Math.random() < 0.18) {
          const keys = Object.keys(s.types) as (keyof VehicleTypes)[];
          const k = keys[Math.floor(Math.random()*keys.length)];
          const delta = Math.random() > 0.5 ? 1 : -1;
          const newVal = Math.max(0, Math.min(30, s.types[k] + delta));
          return { ...s, types: { ...s.types, [k]: newVal } };
        }
        return s;
      }));
    }, 3500);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#F6F5F1] text-zinc-900 font-[Inter,system-ui] overflow-hidden">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@500&display=swap');
        .marker-pin {
          width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;
          border:2px solid white; box-shadow:0 8px 20px rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.14);
          font-family: Inter, sans-serif; font-weight:800; font-size:13px; color:white;
          background:#111; position:relative; transition: transform .22s cubic-bezier(.34,1.56,.64,1), background .2s;
          cursor:pointer;
        }
        .marker-pin.selected { background:#D6FF57; color:#111; transform:scale(1.18); border-color:#111; z-index:999 !important; box-shadow:0 12px 28px rgba(0,0,0,.22); }
        .marker-pin.empty { background:#9CA3AF; color:white; }
        .marker-pin .dot { position:absolute; bottom:-1px; right:-1px; width:13px; height:13px; border-radius:50%; border:2px solid white; }
        .marker-pin .dot.active { background:#00D166; } 
        .marker-pin .dot.busy { background:#FFB800; }
        .marker-pin .dot.empty { background:#EF4444; }
        .picked-point-marker {
          width:20px;height:20px;border-radius:50%;
          background:#D6FF57;border:3px solid #0A0A0A;
          box-shadow:0 0 0 4px rgba(255,255,255,.92), 0 8px 22px rgba(0,0,0,.28);
        }
        .leaflet-container { font-family: Inter, sans-serif; }
      `}</style>

      {/* HEADER */}
      <header className="h-[56px] lg:h-[60px] bg-[#0A0A0A] text-white flex items-center justify-between px-3 lg:px-5 shrink-0 relative z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-[10px] bg-[#D6FF57] flex items-center justify-center text-black font-black text-[18px] tracking-tighter">Л</div>
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-2">
              <span className="font-black text-[16px] tracking-[-0.02em]">ВЕЛОБАЙК</span>
              <span className="text-[10px] font-bold tracking-widest bg-white/10 border border-white/10 px-1.5 py-0.5 rounded">ЛИПЕЦК</span>
            </div>
            <span className="text-[10px] text-white/60 font-medium tracking-wide mt-[2px]">ТОЛЬКО ПО ГОРОДУ • 21 СТАНЦИЯ</span>
          </div>
          <div className="hidden lg:flex items-center gap-2 ml-6">
            <div className="h-6 w-px bg-white/10" />
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-white/70 bg-white/[0.06] border border-white/10 rounded-full px-3 py-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {filteredTotals} свободно сейчас
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 lg:gap-3">
          <div className="hidden md:flex items-center gap-2 text-[12px] bg-white/[0.07] border border-white/10 rounded-full px-3 h-8">
            <span>🌤️ +19°</span><span className="text-white/40">|</span><span className="text-white/60">ветер 2 м/с • сухо, кати</span>
          </div>
          <div className="hidden lg:flex items-center gap-1.5 p-1 bg-white/[0.06] rounded-full border border-white/10">
            <button onClick={() => setMapStyle("light")} className={`px-3 h-6 rounded-full text-[11px] font-bold tracking-wide transition ${mapStyle==="light" ? "bg-white text-black" : "text-white/60 hover:text-white"}`}>СХЕМА</button>
            <button onClick={() => setMapStyle("sat")} className={`px-3 h-6 rounded-full text-[11px] font-bold tracking-wide transition ${mapStyle==="sat" ? "bg-white text-black" : "text-white/60 hover:text-white"}`}>СПУТНИК</button>
          </div>
          
          <button className="lg:hidden w-8 h-8 rounded-full bg-white text-black flex items-center justify-center" onClick={()=>setMobileSheet(m=> m==="map"?"list":"map")}>
            {mobileSheet==="map" ? "☰" : "🗺️"}
          </button>
        </div>
      </header>

      {/* MAIN */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        
        {/* SIDEBAR */}
        <aside className={`
          bg-white border-r border-black/[0.06] flex flex-col
          lg:w-[380px] w-full shrink-0
          lg:order-1 order-2
          lg:h-full
          ${mobileSheet==="list" ? "flex h-[70dvh] lg:h-full" : "hidden lg:flex"}
          z-20
        `}>
          {/* Search + stats */}
          <div className="p-4 border-b border-black/5 space-y-4 shrink-0">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-[14px]">⌕</span>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Поиск: парк, вокзал, соборная..." className="w-full h-11 pl-9 pr-3 bg-[#F6F5F1] border border-black/5 rounded-xl text-[14px] font-medium placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D6FF57] focus:border-black" />
              {search && <button onClick={()=>setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-black text-white rounded-full text-[12px]">✕</button>}
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div className="bg-[#0A0A0A] text-white rounded-[14px] p-2.5">
                <div className="text-[20px] font-black leading-none tracking-tight">{totals.all}</div>
                <div className="text-[10px] font-bold tracking-widest text-white/50 mt-1 uppercase">Всего</div>
              </div>
              <div className="bg-[#F6F5F1] border border-black/5 rounded-[14px] p-2.5">
                <div className="text-[20px] font-black leading-none">{totals.escooter}</div>
                <div className="text-[10px] font-bold tracking-widest text-zinc-500 mt-1 uppercase">E-SAM</div>
              </div>
              <div className="bg-[#F6F5F1] border border-black/5 rounded-[14px] p-2.5">
                <div className="text-[20px] font-black leading-none">{totals.velo + totals.evelo}</div>
                <div className="text-[10px] font-bold tracking-widest text-zinc-500 mt-1 uppercase">Вело</div>
              </div>
              <div className="bg-[#D6FF57] border border-black/10 rounded-[14px] p-2.5">
                <div className="text-[20px] font-black leading-none text-black">{DRAWN_BIKE_PATHS.length}</div>
                <div className="text-[10px] font-bold tracking-widest text-black/60 mt-1 uppercase">Трасс</div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="p-4 space-y-4 border-b border-black/5 shrink-0">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-black tracking-[0.14em] text-zinc-500">ТРАНСПОРТ</h3>
              <button onClick={()=>setFilters({velo:true,evelo:true,kick:true,escooter:true})} className="text-[11px] font-bold underline decoration-dotted">Сбросить</button>
            </div>

            <div className="space-y-2">
              {[
                {key:"escooter" as const, label:"Электросамокаты", icon:"🛴", count:totals.escooter, color:"bg-[#0A0A0A]"},
                {key:"kick" as const, label:"Самокаты", icon:"⚡", count:totals.kick, color:"bg-zinc-600"},
                {key:"evelo" as const, label:"Электровелосипеды", icon:"🚲", count:totals.evelo, color:"bg-[#00C260]"},
                {key:"velo" as const, label:"Велосипеды", icon:"🚴", count:totals.velo, color:"bg-[#FFB800]"},
              ].map(item=>{
                const on = filters[item.key];
                return (
                  <div key={item.key} className={`group flex items-center justify-between p-2.5 rounded-xl border transition ${on ? "bg-white border-black shadow-sm" : "bg-[#F6F5F1] border-transparent opacity-60"}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full ${item.color} text-white flex items-center justify-center text-[16px]`}>{item.icon}</div>
                      <div>
                        <div className="text-[13px] font-bold leading-none">{item.label}</div>
                        <div className="text-[11px] text-zinc-500 mt-1 font-medium">{item.count} шт</div>
                      </div>
                    </div>
                    <button onClick={()=>setFilters(f=>({...f,[item.key]:!f[item.key]}))} className={`w-10 h-[22px] rounded-full p-0.5 transition flex ${on ? "bg-[#0A0A0A] justify-end" : "bg-zinc-300 justify-start"}`}>
                      <div className="w-[18px] h-[18px] rounded-full bg-white shadow" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F6F5F1] border border-black/5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#00C260] text-white flex items-center justify-center">🛣️</div>
                <div>
                  <div className="text-[12px] font-black tracking-wide">ВЕЛОДОРОЖКИ</div>
                  <div className="text-[10px] text-zinc-500 font-medium">Примерные, ~12.6 км</div>
                </div>
              </div>
              <button onClick={()=>setShowPaths(p=>!p)} className={`w-10 h-[22px] rounded-full p-0.5 transition flex ${showPaths ? "bg-[#00C260] justify-end" : "bg-zinc-300 justify-start"}`}>
                <div className="w-[18px] h-[18px] rounded-full bg-white shadow" />
              </button>
            </div>
          </div>

          {/* Stations list */}
          <div className="flex-1 overflow-hidden flex flex-col min-h-0">
            <div className="px-4 py-3 flex items-center justify-between shrink-0">
              <h3 className="text-[11px] font-black tracking-[0.14em] text-zinc-500">СТАНЦИИ • {filteredStations.length}</h3>
              <span className="text-[10px] font-mono text-zinc-400">{filteredTotals} ТС</span>
            </div>
            <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1.5 scrollbar-thin">
              {filteredStations
                .sort((a,b)=>getFilteredCount(b)-getFilteredCount(a))
                .map(st=>{
                  const total = getFilteredCount(st);
                  const isSel = selectedId===st.id;
                  return (
                    <button key={st.id} onClick={()=>{setSelectedId(st.id); setMobileSheet("map");}} className={`w-full text-left p-3 rounded-[14px] border transition flex gap-3 ${isSel ? "bg-[#0A0A0A] border-[#0A0A0A] text-white" : "bg-white border-black/5 hover:border-black/15 hover:shadow-sm"}`}>
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-[13px] shrink-0 ${isSel ? "bg-[#D6FF57] text-black" : total===0 ? "bg-zinc-200 text-zinc-500" : "bg-[#F6F5F1] text-black border border-black/5"}`}>
                        {total}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[13px] leading-tight truncate">{st.name}</span>
                          {st.status==="busy" && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#FFB800] text-black">BUSY</span>}
                          {st.status==="empty" && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-red-500 text-white">EMPTY</span>}
                        </div>
                        <div className={`text-[11px] mt-0.5 truncate ${isSel ? "text-white/60" : "text-zinc-500"}`}>{st.address}</div>
                        <div className="flex gap-1 mt-2">
                          {filters.escooter && st.types.escooter>0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isSel?"bg-white/15 text-white":"bg-zinc-900 text-white"}`}>⚡{st.types.escooter}</span>}
                          {filters.kick && st.types.kick>0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isSel?"bg-white/15 text-white":"bg-zinc-100 border border-black/5"}`}>🛴{st.types.kick}</span>}
                          {filters.evelo && st.types.evelo>0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isSel?"bg-white/15 text-white":"bg-emerald-50 text-emerald-700 border border-emerald-100"}`}>E🚲{st.types.evelo}</span>}
                          {filters.velo && st.types.velo>0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isSel?"bg-white/15 text-white":"bg-amber-50 text-amber-700 border border-amber-100"}`}>🚲{st.types.velo}</span>}
                        </div>
                      </div>
                    </button>
                  );
              })}
              {filteredStations.length===0 && (
                <div className="p-8 text-center">
                  <div className="text-2xl">🙈</div>
                  <div className="text-[13px] font-bold mt-2">Ничего не нашли</div>
                  <div className="text-[12px] text-zinc-500 mt-1">Попробуй сбросить фильтры или поиск</div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* MAP AREA */}
        <div className={`flex-1 relative bg-[#EDEBE6] overflow-hidden lg:order-2 order-1 ${mobileSheet==="map" ? "flex h-[52dvh] lg:h-full" : "hidden lg:flex"}`}>
          <MapView 
            stations={filteredStations}
            allStations={stations}
            paths={DRAWN_BIKE_PATHS}
            showPaths={showPaths}
            selectedId={selectedId}
            onSelect={(id)=>{setSelectedId(id); setPickedPoint(null);}}
            pickedPoint={pickedPoint}
            onPickPoint={(point)=>{setPickedPoint(point); setSelectedId(null);}}
            mapStyle={mapStyle}
            routeActive={routeActive}
            getFilteredCount={getFilteredCount}
          />

          {/* Map overlays */}
          <div className="absolute top-3 left-3 z-[500] flex flex-col gap-2">
            <div className="bg-white rounded-full shadow-[0_4px_20px_rgba(0,0,0,0.12)] border border-black/5 p-1 flex flex-col gap-1">
              <button onClick={()=>{ const m = (window as any)._lipMap as L.Map; m?.zoomIn(); }} className="w-9 h-9 rounded-full bg-white hover:bg-black hover:text-white transition flex items-center justify-center font-bold text-[18px]">+</button>
              <div className="h-px bg-black/5 mx-2" />
              <button onClick={()=>{ const m = (window as any)._lipMap as L.Map; m?.zoomOut(); }} className="w-9 h-9 rounded-full bg-white hover:bg-black hover:text-white transition flex items-center justify-center font-bold text-[18px]">−</button>
            </div>
            <button onClick={()=>{ const m = (window as any)._lipMap as L.Map; m?.flyTo([52.6088,39.5992],14,{duration:0.8});}} className="w-9 h-9 rounded-full bg-white shadow-[0_4px_20px_rgba(0,0,0,0.12)] border border-black/5 flex items-center justify-center hover:bg-black hover:text-white transition">⌖</button>
          </div>

          <div className="absolute top-3 right-3 z-[500] flex gap-2">
            <div className="hidden lg:flex bg-white rounded-full shadow-[0_4px_20px_rgba(0,0,0,0.12)] border border-black/5 p-1">
              <button onClick={()=>setMapStyle("light")} className={`px-4 h-8 rounded-full text-[12px] font-bold transition ${mapStyle==="light" ? "bg-black text-white" : "text-zinc-500 hover:text-black"}`}>Карта</button>
              <button onClick={()=>setMapStyle("sat")} className={`px-4 h-8 rounded-full text-[12px] font-bold transition ${mapStyle==="sat" ? "bg-black text-white" : "text-zinc-500 hover:text-black"}`}>Спутник</button>
            </div>
            <div className="bg-[#0A0A0A] text-white rounded-full shadow-[0_4px_20px_rgba(0,0,0,0.22)] px-3 h-10 flex items-center gap-2 border border-white/10">
              <span className="w-2 h-2 rounded-full bg-[#D6FF57] animate-pulse" />
              <span className="text-[11px] font-mono font-bold tracking-wide">ONLINE • ЛИПЕЦК</span>
            </div>
          </div>

          <div className="absolute bottom-3 left-3 right-3 lg:right-auto z-[500] flex gap-3 items-end">
            <div className="bg-white/90 backdrop-blur-xl border border-black/5 rounded-[16px] shadow-[0_8px_28px_rgba(0,0,0,0.12)] p-3 hidden lg:flex gap-4">
              <div className="flex items-center gap-2">
                <span className="w-8 h-[4px] rounded-full bg-[#00C260]" />
                <span className="text-[11px] font-bold">Выделенная</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-8 h-[4px] rounded-full bg-[#FFB800] border border-dashed border-black/20" style={{borderWidth:"2px 0 0 0", background:"transparent", borderStyle:"dashed"}} />
                <span className="text-[11px] font-bold">Совмещ.</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-8 h-[4px] rounded-full bg-[#00C260]/40" style={{borderTop:"3px dotted #00C260", background:"transparent"}} />
                <span className="text-[11px] font-bold">Парк</span>
              </div>
              <span className="text-[10px] text-zinc-500 font-medium border-l border-black/10 pl-3 ml-1">Дорожки примерные • ~12.6 км</span>
            </div>
          </div>

          {/* Picked map point */}
          {pickedPoint && (
            <div className="absolute bottom-3 left-3 right-3 lg:left-auto lg:right-3 lg:bottom-3 lg:w-[360px] z-[620] bg-white rounded-[18px] shadow-[0_16px_48px_rgba(0,0,0,0.18)] border border-black/5 overflow-hidden animate-in slide-in-from-bottom-2 duration-300">
              <div className="h-1.5 w-full bg-[#D6FF57]" />
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-black text-[16px] leading-tight tracking-tight">Map point</h3>
                    <p className="text-[12px] text-zinc-500 font-medium mt-1">lat {pickedPoint.lat.toFixed(6)} / lng {pickedPoint.lng.toFixed(6)}</p>
                  </div>
                  <button onClick={()=>setPickedPoint(null)} className="w-8 h-8 rounded-full bg-[#F6F5F1] hover:bg-black hover:text-white transition flex items-center justify-center">×</button>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <code className="min-w-0 flex-1 bg-[#F6F5F1] border border-black/5 rounded-[10px] px-3 py-2 text-[12px] font-mono font-bold text-zinc-800 overflow-x-auto whitespace-nowrap">{pickedPointSnippet}</code>
                  <button onClick={()=>void navigator.clipboard?.writeText(pickedPointSnippet)} className="h-9 px-3 rounded-[10px] bg-[#0A0A0A] text-white text-[11px] font-black hover:bg-black transition">COPY</button>
                </div>
              </div>
            </div>
          )}

          {/* Selected Station Card */}
          {selectedStation && (
            <div className="absolute bottom-3 left-3 right-3 lg:left-auto lg:right-3 lg:bottom-3 lg:w-[380px] z-[600] bg-white rounded-[22px] shadow-[0_16px_48px_rgba(0,0,0,0.18)] border border-black/5 overflow-hidden animate-in slide-in-from-bottom-2 duration-300">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#D6FF57] via-[#00C260] to-[#0A0A0A]" />
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-[18px] leading-tight tracking-tight">{selectedStation.name}</h3>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${selectedStation.status==="active" ? "bg-[#00C260] text-white" : selectedStation.status==="busy" ? "bg-[#FFB800] text-black" : "bg-red-500 text-white"}`}>{selectedStation.status.toUpperCase()}</span>
                    </div>
                    <p className="text-[12px] text-zinc-500 font-medium mt-1">{selectedStation.address}</p>
                  </div>
                  <button onClick={()=>setSelectedId(null)} className="w-8 h-8 rounded-full bg-[#F6F5F1] hover:bg-black hover:text-white transition flex items-center justify-center">✕</button>
                </div>

                <div className="grid grid-cols-4 gap-2 mt-4">
                  <div className={`rounded-[14px] p-2.5 border ${filters.escooter ? "bg-[#0A0A0A] text-white border-black" : "bg-zinc-100 opacity-40"}`}>
                    <div className="text-[11px] font-bold opacity-70">E-SAM</div>
                    <div className="text-[20px] font-black leading-none mt-1">{selectedStation.types.escooter}</div>
                    <div className="text-[10px] mt-1 opacity-60">🛴 • 25км/ч</div>
                  </div>
                  <div className={`rounded-[14px] p-2.5 border ${filters.kick ? "bg-white border-black/10" : "bg-zinc-100 opacity-40"}`}>
                    <div className="text-[11px] font-bold text-zinc-500">KICK</div>
                    <div className="text-[20px] font-black leading-none mt-1">{selectedStation.types.kick}</div>
                    <div className="text-[10px] mt-1 text-zinc-500">обыч.</div>
                  </div>
                  <div className={`rounded-[14px] p-2.5 border ${filters.evelo ? "bg-emerald-50 border-emerald-200" : "bg-zinc-100 opacity-40"}`}>
                    <div className="text-[11px] font-bold text-emerald-700">E-BIKE</div>
                    <div className="text-[20px] font-black leading-none mt-1 text-emerald-700">{selectedStation.types.evelo}</div>
                    <div className="text-[10px] mt-1 text-emerald-700/60">мотор 250W</div>
                  </div>
                  <div className={`rounded-[14px] p-2.5 border ${filters.velo ? "bg-amber-50 border-amber-200" : "bg-zinc-100 opacity-40"}`}>
                    <div className="text-[11px] font-bold text-amber-700">BIKE</div>
                    <div className="text-[20px] font-black leading-none mt-1 text-amber-700">{selectedStation.types.velo}</div>
                    <div className="text-[10px] mt-1 text-amber-700/60">мех.</div>
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  <button onClick={()=>setRouteActive(r=>!r)} className={`flex-1 h-11 rounded-full font-bold text-[13px] flex items-center justify-center gap-2 transition ${routeActive ? "bg-[#D6FF57] text-black border border-black" : "bg-[#F6F5F1] border border-black/5 hover:bg-black hover:text-white"}`}>
                    {routeActive ? "✓ Маршрут построен" : "↗ Построить маршрут"}
                  </button>
                  <button className="flex-1 h-11 rounded-full bg-[#0A0A0A] text-white font-bold text-[13px] hover:bg-black transition flex items-center justify-center gap-2">
                    Забронировать • {getFilteredCount(selectedStation)}
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500 font-medium bg-[#F6F5F1] rounded-full px-3 py-2">
                  <span>📍 {selectedStation.lat.toFixed(4)}, {selectedStation.lng.toFixed(4)}</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> обновлено только что</span>
                </div>
              </div>
            </div>
          )}

          {/* Mobile Legend */}
          <div className="lg:hidden absolute bottom-[88px] left-3 z-[500] bg-white/90 backdrop-blur rounded-full px-3 py-1.5 border border-black/5 shadow text-[10px] font-bold flex gap-3">
            <span className="flex items-center gap-1"><span className="w-3 h-1 bg-[#00C260] rounded-full" /> выделенная</span>
            <span className="flex items-center gap-1"><span className="w-3 h-1 border-t-2 border-dashed border-[#FFB800]" /> совмещ</span>
          </div>

          {/* Mobile switcher */}
          <div className="lg:hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-[500] bg-[#0A0A0A] p-1 rounded-full flex gap-1 shadow-xl border border-white/10">
            <button onClick={()=>setMobileSheet("map")} className={`px-5 h-9 rounded-full text-[12px] font-bold transition ${mobileSheet==="map" ? "bg-white text-black" : "text-white/60"}`}>Карта</button>
            <button onClick={()=>setMobileSheet("list")} className={`px-5 h-9 rounded-full text-[12px] font-bold transition ${mobileSheet==="list" ? "bg-white text-black" : "text-white/60"}`}>Список • {filteredStations.length}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MapView({ stations, allStations, paths, showPaths, selectedId, onSelect, pickedPoint, onPickPoint, mapStyle, routeActive, getFilteredCount }: {
  stations: Station[],
  allStations: Station[],
  paths: BikePath[],
  showPaths: boolean,
  selectedId: number | null,
  onSelect: (id:number)=>void,
  pickedPoint: PickedPoint | null,
  onPickPoint: (point: PickedPoint)=>void,
  mapStyle: "light" | "sat",
  routeActive: boolean,
  getFilteredCount: (s:Station)=>number
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const pathsGroupRef = useRef<L.LayerGroup | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);
  const pickedMarkerRef = useRef<L.Marker | null>(null);
  const routeRef = useRef<L.Polyline | null>(null);

  // init map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
      zoomAnimation: true,
    }).setView([52.6088, 39.5992], 13.6);
    mapRef.current = map;
    (window as any)._lipMap = map;

    // tiles
    tileRef.current = L.tileLayer(
      mapStyle === "light"
        ? "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 19,
        attribution: "© OSM © CARTO © Esri",
      }
    ).addTo(map);

    L.control.attribution({ position: "bottomright", prefix: false }).addTo(map);

    pathsGroupRef.current = L.layerGroup().addTo(map);
    markersGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // tiles style change
  useEffect(() => {
    if (!mapRef.current || !tileRef.current) return;
    const newUrl = mapStyle === "light"
      ? "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
      : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
    tileRef.current.setUrl(newUrl);
  }, [mapStyle]);

  // paths
  useEffect(() => {
    if (!pathsGroupRef.current) return;
    pathsGroupRef.current.clearLayers();
    if (!showPaths) return;

    paths.forEach(p => {
      // white halo
      L.polyline(p.coords as L.LatLngExpression[], {
        color: "white",
        weight: p.kind === "main" ? 9 : 7,
        opacity: 0.9,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(pathsGroupRef.current!);

      let opts: L.PolylineOptions = {};
      if (p.kind === "main") {
        opts = { color: "#00C260", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" };
      } else if (p.kind === "shared") {
        opts = { color: "#FF9A00", weight: 4, opacity: 0.9, dashArray: "8 10", lineCap: "butt" };
      } else {
        opts = { color: "#00C260", weight: 4, opacity: 0.7, dashArray: "2 12", lineCap: "round" };
      }
      const poly = L.polyline(p.coords as L.LatLngExpression[], opts).addTo(pathsGroupRef.current!);
      poly.bindTooltip(`<b>${p.name}</b><br>${p.length} • ${p.kind === "main" ? "выделенная" : p.kind === "shared" ? "совмещенная" : "парковая"}`, { sticky: true, opacity: 0.95 });
    });
  }, [paths, showPaths]);

  // markers
  useEffect(() => {
    if (!markersGroupRef.current || !mapRef.current) return;
    markersGroupRef.current.clearLayers();

    stations.forEach(st => {
      const total = getFilteredCount(st);
      const isSelected = selectedId === st.id;
      const dotClass = st.status === "active" ? "active" : st.status === "busy" ? "busy" : "empty";

      const icon = L.divIcon({
        className: "",
        html: `<div class="marker-pin ${isSelected ? "selected" : ""} ${total===0 ? "empty" : ""}">${total}<div class="dot ${dotClass}"></div></div>`,
        iconSize: [44,44],
        iconAnchor: [22,22],
      });

      const marker = L.marker([st.lat, st.lng], { icon }).addTo(markersGroupRef.current!);
      marker.on("click", (event) => {
        L.DomEvent.stopPropagation(event);
        onSelect(st.id);
      });
      // tooltip on hover
      marker.bindTooltip(`${st.name}<br><span style="opacity:.7">${total} свободно</span>`, { direction: "top", offset: [0,-18] });
    });
  }, [stations, selectedId, getFilteredCount, onSelect]);

  // picked map point
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const handleClick = (event: L.LeafletMouseEvent) => {
      onPickPoint({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      });
    };

    map.on("click", handleClick);

    return () => {
      map.off("click", handleClick);
    };
  }, [onPickPoint]);

  useEffect(() => {
    if (!mapRef.current) return;

    if (pickedMarkerRef.current) {
      pickedMarkerRef.current.remove();
      pickedMarkerRef.current = null;
    }

    if (!pickedPoint) return;

    const icon = L.divIcon({
      className: "",
      html: `<div class="picked-point-marker"></div>`,
      iconSize: [20,20],
      iconAnchor: [10,10],
    });

    pickedMarkerRef.current = L.marker([pickedPoint.lat, pickedPoint.lng], {
      icon,
      interactive: false,
    }).addTo(mapRef.current);
  }, [pickedPoint]);

  // fly to selected
  useEffect(() => {
    if (!mapRef.current || selectedId === null) return;
    const st = allStations.find(s=>s.id===selectedId);
    if (!st) return;
    mapRef.current.flyTo([st.lat, st.lng], 15, { duration: 0.8 });
  }, [selectedId, allStations]);

  // route
  useEffect(() => {
    if (!mapRef.current || !pathsGroupRef.current) return;
    if (routeRef.current) {
      routeRef.current.remove();
      routeRef.current = null;
    }
    if (!routeActive || selectedId === null) return;
    const target = allStations.find(s=>s.id===selectedId);
    if (!target) return;
    // fake start point in center around Соборной
    const start: [number, number] = [52.6119, 39.5977];
    const mid: [number, number] = [(start[0]+target.lat)/2 + 0.003, (start[1]+target.lng)/2 - 0.002];
    const coords: [number,number][] = [start, mid, [target.lat, target.lng]];

    // halo
    L.polyline(coords, { color: "white", weight: 10, opacity: 0.9 }).addTo(pathsGroupRef.current!);
    const line = L.polyline(coords, { color: "#0A0A0A", weight: 4, dashArray: "10 12", lineCap: "round" }).addTo(pathsGroupRef.current!);
    routeRef.current = line;

    let offset = 0;
    const iv = setInterval(() => {
      offset = (offset + 1) % 22;
      if (routeRef.current) {
        (routeRef.current as any).setStyle({ dashOffset: `${offset}` });
      }
    }, 60);

    mapRef.current.fitBounds(L.latLngBounds(coords as any).pad(0.35), { animate: true });

    return () => clearInterval(iv);
  }, [routeActive, selectedId, allStations]);

  return <div ref={containerRef} className="absolute inset-0" />;
}
